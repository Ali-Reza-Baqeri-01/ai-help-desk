// The work of the AI: sorting new messages, notes and drafts.
// It only proposes: a person agrees, changes or sends.
import { and, eq, gt, ne } from "drizzle-orm";
import * as t from "@/db/schema";
import type { Db } from "@/db/types";
import { getTicket, loadDesk, type TicketDetails } from "@/lib/desk";
import { firstName } from "@/lib/rules";
import { writeDraft } from "@/lib/tickets";
import { categoryShape, checkCategory, checkDraft, checkSolution, draftShape, solutionShape } from "./answers";
import type { AiClient, AiRequest } from "./client";
import { collectFacts } from "./facts";
import { hidePrivateDetails } from "./hide";
import { CATEGORY_PROMPT, draftPrompt, factsMessage, SOLUTION_PROMPT, type DraftKind } from "./prompts";

/** An error with a message that the support person can read. */
export class AiProblem extends Error {}

export type AiOptions = { ai: AiClient; dailyLimit: number };

/**
 * Proposes what kind of problem a new message is about.
 * Nothing changes until a person agrees: see setCategory in lib/tickets.ts.
 */
export async function proposeCategory(db: Db, ticketId: number, options: AiOptions) {
  const { ticket } = await prepare(db, ticketId);
  const messages = ticket.messages
    .slice(-10)
    .map(({ sender, text }) => ({ from: sender, text: hidePrivateDetails(text) }));

  const answer = await askTwice(
    db,
    options,
    {
      purpose: "category", system: CATEGORY_PROMPT, user: JSON.stringify({ messages }), shape: categoryShape,
      clientId: ticket.clientId, factIds: [], newestMessage: messages.at(-1)?.text,
    },
    checkCategory,
  );

  // Nothing to ask when a person already chose this category, or when the problem is over.
  const isNew = answer.category !== ticket.category && !(answer.says_solved && ticket.category);
  await db
    .update(t.tickets)
    .set({
      proposedCategory: isNew ? answer.category : null,
      proposedReason: isNew ? answer.reason : null,
      nextStep: answer.says_solved ? "close" : null,
      nextStepNote: answer.says_solved ? "AI read that the client says it is solved." : null,
    })
    .where(eq(t.tickets.id, ticketId));
}

export async function findSolution(db: Db, ticketId: number, options: AiOptions) {
  const { ticket, facts } = await prepare(db, ticketId);
  const confirmed = ticket.system?.incident?.cause ? `incident:${ticket.system.id}` : null;

  // Sample answers cannot know what a check found, so code writes this note for them.
  const known = !options.ai.isReal && knownSolution(ticket, confirmed);
  const solution = known || (await askTwice(
    db,
    options,
    {
      purpose: "solution", system: SOLUTION_PROMPT, user: factsMessage(facts), shape: solutionShape,
      clientId: ticket.clientId, factIds: facts.map((fact) => fact.id),
    },
    (raw) => checkSolution(raw, facts, confirmed),
  ));

  const row = {
    ...solution,
    evidence: solution.evidence.map((id) => ({ id, label: facts.find((fact) => fact.id === id)!.label })),
    createdAt: new Date(),
  };
  await db
    .insert(t.suggestions)
    .values({ ticketId, ...row })
    .onConflictDoUpdate({ target: t.suggestions.ticketId, set: row });
}

/** Writes a draft in the reply box and returns its text. */
export async function draftMessage(db: Db, ticketId: number, kind: DraftKind, options: AiOptions) {
  const { ticket, facts, otherClients } = await prepare(db, ticketId);
  const { suggestion, system } = ticket;
  const incident = system?.incident;

  const text = kind === "reply" && !options.ai.isReal && incident?.cause
    ? `Hi ${ticket.firstName}, ${incident.status === "fixed" ? incident.fixedMessage : incident.updateMessage}`
    : await askTwice(
        db,
        options,
        {
          purpose: kind, system: draftPrompt(kind), shape: draftShape,
          user: factsMessage(facts, suggestion && !suggestion.isOld ? suggestion : null),
          clientId: ticket.clientId, factIds: facts.map((fact) => fact.id),
        },
        (raw) => checkDraft(raw, otherClients),
      );

  await writeDraft(db, ticketId, text, "ai");
  return text;
}

async function prepare(db: Db, ticketId: number) {
  const [ticket, desk] = await Promise.all([getTicket(db, ticketId), loadDesk(db)]);
  if (!ticket) throw new AiProblem("This ticket does not exist.");
  const otherClients = desk.tickets
    .filter((other) => other.id !== ticketId)
    .flatMap(({ client }) => [client.name, firstName(client.name), client.company]);
  return { ticket, facts: collectFacts(ticket, desk), otherClients };
}

function knownSolution(ticket: TicketDetails, confirmed: string | null) {
  const { system } = ticket;
  if (!confirmed || !system?.incident?.cause) return null;
  const { incident } = system;
  const isFixed = incident.status === "fixed";
  return {
    cause: isFixed ? "This problem is fixed" : `The cause is on our side: ${system.name}`,
    reason: incident.cause!,
    steps: isFixed ? [`Ask ${ticket.firstName} if everything works now.`, "Close the ticket."] : incident.steps,
    certainty: "confirmed" as const,
    evidence: [confirmed],
  };
}

/** Asks the AI. If the answer breaks a rule, asks one more time, then gives up. */
async function askTwice<T>(db: Db, { ai, dailyLimit }: AiOptions, request: AiRequest, check: (raw: string) => T) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (ai.isReal) await stopAtDailyLimit(db, dailyLimit);
    const started = Date.now();
    const [call] = await db
      .insert(t.aiCalls)
      .values({ purpose: request.purpose, model: ai.model, status: "started" })
      .returning({ id: t.aiCalls.id });
    const finish = (status: "ok" | "error") =>
      db.update(t.aiCalls).set({ status, milliseconds: Date.now() - started }).where(eq(t.aiCalls.id, call.id));

    try {
      const answer = check(await ai.ask(request));
      await finish("ok");
      return answer;
    } catch (error) {
      await finish("error");
      console.error(`AI ${request.purpose}, attempt ${attempt}:`, error instanceof Error ? error.message : error);
    }
  }
  throw new AiProblem("The AI could not help this time. You can try again, or write the reply yourself.");
}

async function stopAtDailyLimit(db: Db, dailyLimit: number) {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const used = await db.$count(
    t.aiCalls,
    and(gt(t.aiCalls.createdAt, dayAgo), ne(t.aiCalls.model, "sample answers")),
  );
  if (used >= dailyLimit) {
    throw new AiProblem("The AI has reached its daily limit. You can still write replies yourself.");
  }
}
