// Reading: everything the pages need, already in the right shape.
import { asc, eq } from "drizzle-orm";
import * as t from "@/db/schema";
import type { Db } from "@/db/types";
import { buildOverview, CATEGORY_NAMES, firstName, isAbout, type RuleSystem, type RuleTicket } from "./rules";

/** All tickets and systems, with what the rules need to know about them. */
export async function loadDesk(db: Db) {
  const [ticketRows, systemRows] = await Promise.all([
    db.query.tickets.findMany({
      orderBy: asc(t.tickets.id),
      with: {
        client: { with: { systems: true } },
        messages: { orderBy: asc(t.messages.id) },
        draft: true,
      },
    }),
    db.query.systems.findMany({ orderBy: asc(t.systems.position), with: { incidents: true } }),
  ]);

  const tickets = ticketRows.map((row) => ({
    ...row,
    clientName: row.client.name,
    systemIds: row.client.systems.map((link) => link.systemId),
    lastMessage: row.messages.at(-1)!,
  })) satisfies RuleTicket[];

  const systems = systemRows.map(({ incidents, ...system }) => ({
    ...system,
    incident: incidents[0] ?? null,
  })) satisfies RuleSystem[];

  return { tickets, systems };
}

export type Desk = Awaited<ReturnType<typeof loadDesk>>;

export function getOverview({ tickets, systems }: Desk) {
  return {
    ...buildOverview(tickets, systems),
    openTickets: tickets.filter((ticket) => ticket.status === "open").length,
    problems: systems.filter((system) => system.incident?.status === "open").length,
  };
}

/** Each system with the open tickets that are about it. */
export function getSystems({ tickets, systems }: Desk) {
  return systems.map((system) => {
    const reportedBy = tickets.filter((ticket) => ticket.status === "open" && isAbout(ticket, system));
    return {
      ...system,
      reportedBy: reportedBy.map((ticket) => ({ ticketId: ticket.id, name: ticket.clientName })),
      draftsReady:
        reportedBy.length > 0 &&
        reportedBy.every((ticket) => ticket.draft?.source === "template" && ticket.draft.text),
    };
  });
}

/** One ticket with everything the chat and the client info panel show. */
export async function getTicket(db: Db, ticketId: number) {
  const [ticket, desk] = await Promise.all([
    db.query.tickets.findFirst({
      where: eq(t.tickets.id, ticketId),
      with: {
        client: { with: { facts: true, pastProblems: true, systems: { with: { system: true } } } },
        messages: { orderBy: asc(t.messages.id) },
        draft: true,
        suggestion: true,
      },
    }),
    loadDesk(db),
  ]);
  if (!ticket) return null;

  const systemIds = ticket.client.systems.map((link) => link.systemId);
  const system = desk.systems.find((s) => isAbout({ systemIds, category: ticket.category }, s)) ?? null;
  const peers = system
    ? desk.tickets.filter((other) => other.id !== ticketId && other.status === "open" && isAbout(other, system))
    : [];

  // The suggestion is old when our system was checked or fixed after it was written.
  const lastChange = Math.max(
    system?.incident?.checkedAt?.getTime() ?? 0,
    system?.incident?.fixedAt?.getTime() ?? 0,
  );
  // When the note blames our system, code adds the other clients with the same problem.
  // The AI often names them too, but not always, and this link must never be missed.
  const blamesSystem = ticket.suggestion?.evidence.some(
    ({ id }) =>
      id === `system:${system?.id}` || id === `incident:${system?.id}` ||
      peers.some((peer) => id === `ticket:${peer.id}`),
  );
  const suggestion = ticket.suggestion && {
    ...ticket.suggestion,
    alsoReportedBy: blamesSystem ? peers.map((peer) => ({ ticketId: peer.id, name: peer.clientName })) : [],
    isOld: ticket.suggestion.createdAt.getTime() < lastChange,
  };

  // What would happen if the person agrees with the category the AI proposes.
  const proposed = ticket.proposedCategory;
  const wouldJoin = proposed && desk.systems.find((s) => isAbout({ systemIds, category: proposed }, s));
  const proposal = proposed && {
    category: proposed,
    name: CATEGORY_NAMES[proposed],
    reason: ticket.proposedReason ?? "",
    problemOn: wouldJoin && wouldJoin.incident?.status === "open" ? wouldJoin.name : null,
  };

  return { ...ticket, proposal, suggestion, firstName: firstName(ticket.client.name), systemIds, system, peers };
}

/** How often people used the AI's work as it was. */
export async function getAgreement(db: Db) {
  const [accepted, changed] = await Promise.all(
    (["accepted", "changed"] as const).map((outcome) =>
      db.$count(t.decisions, eq(t.decisions.outcome, outcome))),
  );
  return { accepted, changed };
}

export type TicketDetails = NonNullable<Awaited<ReturnType<typeof getTicket>>>;
