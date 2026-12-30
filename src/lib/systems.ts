// Writing: what the support person can do with our own systems.
import { and, eq } from "drizzle-orm";
import * as t from "@/db/schema";
import type { Db } from "@/db/types";
import { getSystems, loadDesk } from "./desk";
import { firstName } from "./rules";
import { undoDraft, writeDraft } from "./tickets";

/**
 * A simulated check: it "finds" the cause that is stored with the incident.
 * Returns the tickets that are about this system, if a cause was found.
 */
export async function checkSystem(db: Db, systemId: string, now = new Date()) {
  await db.update(t.systems).set({ lastCheckedAt: now }).where(eq(t.systems.id, systemId));
  const incident = await db.query.incidents.findFirst({
    where: and(eq(t.incidents.systemId, systemId), eq(t.incidents.status, "open")),
  });
  if (!incident) return [];

  await db
    .update(t.incidents)
    .set({ cause: incident.hiddenCause, checkedAt: now })
    .where(eq(t.incidents.id, incident.id));
  return (await affectedTickets(db, systemId)).map((ticket) => ticket.ticketId);
}

/** Prepares the same news for every affected client. Nothing is sent. */
export async function draftUpdate(db: Db, systemId: string) {
  const incident = await getIncident(db, systemId);
  if (!incident.cause) throw new Error("Check the system before writing to the clients.");
  for (const { ticketId, name } of await affectedTickets(db, systemId)) {
    await writeDraft(db, ticketId, `Hi ${firstName(name)}, ${incident.updateMessage}`, "template");
  }
}

export async function markAsFixed(db: Db, systemId: string, now = new Date()) {
  const incident = await getIncident(db, systemId);
  if (incident.status === "fixed") return;
  const affected = await affectedTickets(db, systemId);

  await db.transaction(async (tx) => {
    await tx.update(t.incidents).set({ status: "fixed", fixedAt: now }).where(eq(t.incidents.id, incident.id));
    for (const { ticketId, name } of affected) {
      const text = `Hi ${firstName(name)}, ${incident.fixedMessage} Could you try again and tell me if everything works on your side?`;
      await writeDraft(tx, ticketId, text, "template");
      await tx.update(t.tickets).set({ fixNotice: true }).where(eq(t.tickets.id, ticketId));
    }
  });
}

/** "Not fixed": the problem is back, so the "it is fixed" drafts go away. */
export async function reopenIncident(db: Db, systemId: string) {
  const incident = await getIncident(db, systemId);
  if (incident.status === "open") return;
  const affected = await affectedTickets(db, systemId);

  await db.transaction(async (tx) => {
    await tx.update(t.incidents).set({ status: "open", fixedAt: null }).where(eq(t.incidents.id, incident.id));
    for (const { ticketId } of affected) {
      const ticket = await tx.query.tickets.findFirst({ where: eq(t.tickets.id, ticketId), with: { draft: true } });
      if (!ticket?.fixNotice) continue;
      if (ticket.draft?.source === "template") await undoDraft(tx, ticketId);
      await tx.update(t.tickets).set({ fixNotice: false }).where(eq(t.tickets.id, ticketId));
    }
  });
}

async function getIncident(db: Db, systemId: string) {
  const incident = await db.query.incidents.findFirst({ where: eq(t.incidents.systemId, systemId) });
  if (!incident) throw new Error("This system has no problem.");
  return incident;
}

async function affectedTickets(db: Db, systemId: string) {
  const system = getSystems(await loadDesk(db)).find((s) => s.id === systemId);
  return system?.reportedBy ?? [];
}
