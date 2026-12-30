// Writing: what the support person can do with a ticket.
import { eq, sql } from "drizzle-orm";
import * as t from "@/db/schema";
import type { Category, DraftSource } from "@/db/schema";
import type { Db } from "@/db/types";

/** Saves a message from a client. It opens a ticket, or continues the one they have. */
export async function receiveMessage(db: Db, clientId: string, text: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [ticket] = await tx
      .insert(t.tickets)
      .values({ clientId, unread: true })
      .onConflictDoUpdate({
        target: t.tickets.clientId,
        set: {
          status: "open", unread: true, nextStep: null, nextStepNote: null,
          proposedCategory: null, proposedReason: null,
        },
      })
      .returning({ id: t.tickets.id });
    await tx.insert(t.messages).values({ ticketId: ticket.id, sender: "client", text, sentAt: now });
    return ticket.id;
  });
}

/** The person agrees with the AI, or chooses another category. Only now is the ticket linked. */
export async function setCategory(db: Db, ticketId: number, category: Category) {
  await db.transaction(async (tx) => {
    const ticket = await tx.query.tickets.findFirst({ where: eq(t.tickets.id, ticketId) });
    if (!ticket) return;
    if (ticket.proposedCategory) {
      await tx.insert(t.decisions).values({
        about: "category",
        outcome: ticket.proposedCategory === category ? "accepted" : "changed",
        aiValue: ticket.proposedCategory,
        personValue: category,
      });
    }
    await tx
      .update(t.tickets)
      .set({ category, proposedCategory: null, proposedReason: null })
      .where(eq(t.tickets.id, ticketId));
    // The old note was written for another kind of problem.
    if (ticket.category !== category) await dismissSuggestion(tx, ticketId);
  });
}

export async function sendMessage(db: Db, ticketId: number, text: string, now = new Date()) {
  await db.transaction(async (tx) => {
    const draft = await tx.query.drafts.findFirst({ where: eq(t.drafts.ticketId, ticketId) });
    if (draft?.source === "ai" && draft.readyText !== null) {
      const outcome = draft.readyText.trim() === text.trim() ? "accepted" : "changed";
      await tx.insert(t.decisions).values({ about: "draft", outcome });
    }
    await tx.insert(t.messages).values({ ticketId, sender: "support", text, sentAt: now });
    await tx.delete(t.drafts).where(eq(t.drafts.ticketId, ticketId));
    // Writing to the client keeps our promise, tells them it is fixed, and reopens a closed ticket.
    await tx
      .update(t.tickets)
      .set({ status: "open", nextStep: null, nextStepNote: null, fixNotice: false, unread: false })
      .where(eq(t.tickets.id, ticketId));
  });
}

export async function setTicketStatus(db: Db, ticketId: number, status: "open" | "closed") {
  await db.update(t.tickets).set({ status, fixNotice: false }).where(eq(t.tickets.id, ticketId));
}

export async function markAsRead(db: Db, ticketId: number) {
  await db.update(t.tickets).set({ unread: false }).where(eq(t.tickets.id, ticketId));
}

/** Saves what the person is typing. */
export async function saveDraft(db: Db, ticketId: number, text: string) {
  await db
    .insert(t.drafts)
    .values({ ticketId, text, source: "person" })
    .onConflictDoUpdate({ target: t.drafts.ticketId, set: { text } });
}

/** Puts a ready text in the reply box, and remembers what was there for Undo. */
export async function writeDraft(db: Db, ticketId: number, text: string, source: DraftSource) {
  const writtenAt = new Date();
  await db
    .insert(t.drafts)
    .values({ ticketId, text, source, writtenAt, readyText: text, previousText: "" })
    .onConflictDoUpdate({
      target: t.drafts.ticketId,
      set: { text, source, writtenAt, readyText: text, previousText: sql`${t.drafts.text}` },
    });
}

/** Brings back what was in the reply box before, and returns it. */
export async function undoDraft(db: Db, ticketId: number) {
  const draft = await db.query.drafts.findFirst({ where: eq(t.drafts.ticketId, ticketId) });
  if (!draft || draft.previousText === null) return draft?.text ?? "";
  await db
    .update(t.drafts)
    .set({ text: draft.previousText, previousText: null, readyText: null, source: "person" })
    .where(eq(t.drafts.ticketId, ticketId));
  return draft.previousText;
}

export async function dismissSuggestion(db: Db, ticketId: number) {
  await db.delete(t.suggestions).where(eq(t.suggestions.ticketId, ticketId));
}
