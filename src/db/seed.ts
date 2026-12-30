import { sql } from "drizzle-orm";
import { addDays, clock, dayOf, romeTime } from "@/lib/time";
import * as t from "./schema";
import type { Category, SystemKind } from "./schema";
import data from "./seed.json";
import type { Db } from "./types";

/** The day the made-up story was written for. All other dates move with it. */
const STORY_DAY = "2026-12-30";

type TicketExtras = Pick<typeof t.tickets.$inferInsert, "nextStep" | "nextStepNote" | "dueNote"> & {
  category: Category;
  due?: string;
};

const ticketExtras: Record<string, TicketExtras> = {
  marta: { category: "remote_access", due: "10:00", dueNote: "Marta has patients from 10:00." },
  elena: { category: "storage" },
  davide: { category: "storage" },
  paolo: { category: "account" },
  sara: { category: "device", nextStep: "close", nextStepNote: "The client wrote that the printer works again." },
  luca: { category: "email", nextStep: "promised", nextStepNote: "Check Luca's email settings" },
};

/** Removes everything and puts the starting data back. */
export async function seed(db: Db, now = new Date()) {
  // The story ends at 09:18, so before 09:30 it is shown as yesterday's.
  const today = clock(now) < "09:30" ? addDays(dayOf(now), -1) : dayOf(now);
  const daysMoved = Math.round((Date.parse(today) - Date.parse(STORY_DAY)) / 86_400_000);

  const messageTime = (time: string, index: number) =>
    time === "Mon" ? romeTime(addDays(today, -2), `11:0${index}`) : romeTime(today, time);

  /** "12 Nov" becomes a real date, as far from today as in the story. */
  const pastDate = (text: string) => {
    const day = new Date(`${text} 2026 UTC`).toISOString().slice(0, 10);
    return addDays(day, daysMoved);
  };

  await db.transaction(async (tx) => {
    // AI calls are not removed, so a reset cannot be used to get around the daily limit.
    for (const table of [
      t.decisions, t.suggestions, t.drafts, t.messages, t.tickets, t.incidents,
      t.clientSystems, t.pastProblems, t.clientFacts, t.systems, t.clients,
    ]) {
      await tx.delete(table);
    }

    await tx.insert(t.systems).values(
      data.systems.map((system, position) => ({
        id: system.id,
        position,
        name: system.name,
        kind: system.kind as SystemKind,
        does: system.does,
        note: system.status ?? "",
        lastCheckedAt: romeTime(today, "08:55"),
      })),
    );

    const broken = data.systems.flatMap((s) => (s.incident ? [{ systemId: s.id, ...s.incident }] : []));
    await tx.insert(t.incidents).values(
      broken.map((incident, index) => ({
        id: index + 1,
        systemId: incident.systemId,
        symptom: incident.symptom,
        hiddenCause: incident.cause_found_by_check,
        steps: incident.steps,
        updateMessage: incident.update_message,
        fixedMessage: incident.fixed_message,
      })),
    );

    await tx.insert(t.clients).values(
      data.clients.map(({ id, name, company, role, phone, email, colour, summary }) => ({
        id, name, company, role, phone, email, colour, summary,
      })),
    );
    await tx.insert(t.clientFacts).values(
      data.clients.flatMap((c) => c.facts.map((fact) => ({ clientId: c.id, ...fact }))),
    );
    await tx.insert(t.pastProblems).values(
      data.clients.flatMap((c) =>
        c.past_problems.map((p) => ({
          clientId: c.id, happenedOn: pastDate(p.date), problem: p.problem, fix: p.fix,
        })),
      ),
    );
    await tx.insert(t.clientSystems).values(
      data.clients.flatMap((c) => c.systems.map((systemId) => ({ clientId: c.id, systemId }))),
    );

    // Clients who have not written yet have no ticket.
    const writers = data.clients.filter((c) => c.messages.length > 0);
    await tx.insert(t.tickets).values(
      writers.map((c, index) => {
        const { due, ...extras } = ticketExtras[c.id];
        return {
          id: index + 1, clientId: c.id, unread: c.unread, ...extras,
          dueAt: due ? romeTime(today, due) : null,
        };
      }),
    );
    // New tickets continue after these numbers.
    await tx.execute(sql`select setval(pg_get_serial_sequence('tickets', 'id'), ${writers.length}::int)`);
    await tx.insert(t.messages).values(
      writers.flatMap((c, index) =>
        c.messages.map((m, order) => ({
          ticketId: index + 1,
          sender: m.sender as "client" | "support",
          text: m.text,
          sentAt: messageTime(m.time, order),
        })),
      ),
    );
  });
}
