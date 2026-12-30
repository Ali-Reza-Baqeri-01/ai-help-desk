"use server";
// Everything the buttons can do. These functions run on the server, but anybody can call
// them, so each one checks what it receives.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { aiOptions } from "@/ai";
import { AiProblem, draftMessage, findSolution, proposeCategory } from "@/ai/helper";
import { db } from "@/db";
import { CATEGORIES } from "@/db/schema";
import { seed } from "@/db/seed";
import { getTicket } from "@/lib/desk";
import * as systems from "@/lib/systems";
import * as tickets from "@/lib/tickets";

export type Result = { error?: string; text?: string };

const ticketId = z.number().int().positive().max(1_000_000);
const systemId = z.string().min(1).max(20);
const messageText = z.string().trim().min(1).max(2000);
const draftText = z.string().max(2000);
const clientMessage = z.string().trim().min(3).max(1000);
const category = z.enum(CATEGORIES);
const draftKind = z.enum(["reply", "info", "check"]);

/** Does the work, refreshes the pages, and turns errors into a message the person can read. */
async function run(work: () => Promise<string | void>): Promise<Result> {
  try {
    const text = await work();
    revalidatePath("/", "layout");
    return text === undefined ? {} : { text };
  } catch (error) {
    if (error instanceof AiProblem) return { error: error.message };
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
}

/** A message from a client. In a real help desk it would come from email or a chat. */
export async function writeAsClient(clientId: string, text: string): Promise<Result> {
  let id = 0;
  const result = await run(async () => {
    const message = clientMessage.parse(text);
    const client = await db.query.clients.findFirst({
      where: (clients, { eq }) => eq(clients.id, z.string().max(20).parse(clientId)),
    });
    if (!client) throw new Error("Unknown client");
    id = await tickets.receiveMessage(db, client.id, message);
    try {
      await proposeCategory(db, id, aiOptions());
    } catch (error) {
      // The message is saved. Without the AI, the person sorts it by hand.
      if (!(error instanceof AiProblem)) throw error;
    }
  });
  if (result.error) return result;
  redirect(`/tickets/${id}`);
}

export const setCategory = async (id: number, chosen: string) =>
  run(() => tickets.setCategory(db, ticketId.parse(id), category.parse(chosen)));

export const sendMessage = async (id: number, text: string) =>
  run(() => tickets.sendMessage(db, ticketId.parse(id), messageText.parse(text)));

export const closeTicket = async (id: number) =>
  run(() => tickets.setTicketStatus(db, ticketId.parse(id), "closed"));

export const reopenTicket = async (id: number) =>
  run(() => tickets.setTicketStatus(db, ticketId.parse(id), "open"));

export const markAsRead = async (id: number) => run(() => tickets.markAsRead(db, ticketId.parse(id)));

export const undoDraft = async (id: number) => run(() => tickets.undoDraft(db, ticketId.parse(id)));

export const dismissSuggestion = async (id: number) =>
  run(() => tickets.dismissSuggestion(db, ticketId.parse(id)));

/** Called while the person types, so it does not refresh the page. */
export async function saveDraft(id: number, text: string) {
  await tickets.saveDraft(db, ticketId.parse(id), draftText.parse(text));
}

export const askForSolution = async (id: number) =>
  run(() => findSolution(db, ticketId.parse(id), aiOptions()));

export const askForDraft = async (id: number, kind: "reply" | "info" | "check") =>
  run(() => draftMessage(db, ticketId.parse(id), draftKind.parse(kind), aiOptions()));

export const checkSystem = async (id: string) =>
  run(async () => {
    // The check is simulated, so it waits a moment like a real one would.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const affected = await systems.checkSystem(db, systemId.parse(id));

    // Notes written before the check are out of date. Write them again with the new facts.
    // If the AI fails, the old note stays and says that it is old.
    await Promise.allSettled(
      affected.map(async (ticket) => {
        const details = await getTicket(db, ticket);
        if (details?.suggestion?.isOld) await findSolution(db, ticket, aiOptions());
      }),
    );
  });

export const draftUpdate = async (id: string) => run(() => systems.draftUpdate(db, systemId.parse(id)));

export const markAsFixed = async (id: string) => run(() => systems.markAsFixed(db, systemId.parse(id)));

export const reopenIncident = async (id: string) => run(() => systems.reopenIncident(db, systemId.parse(id)));

export async function resetDemo() {
  await seed(db);
  revalidatePath("/", "layout");
  redirect("/");
}
