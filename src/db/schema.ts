import { relations } from "drizzle-orm";
import {
  boolean, date, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, unique,
} from "drizzle-orm/pg-core";

export const CATEGORIES = ["storage", "remote_access", "email", "account", "device", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
export type SystemKind = "storage" | "vpn" | "firewall" | "backup";
export type Certainty = "confirmed" | "likely" | "possible" | "unknown";
export type Evidence = { id: string; label: string };
/** Who wrote the draft: the support person, the AI, or a fixed text from an incident. */
export type DraftSource = "person" | "ai" | "template";

const time = (name: string) => timestamp(name, { withTimezone: true });

export const clients = pgTable("clients", {
  id: text().primaryKey(),
  name: text().notNull(),
  company: text().notNull(),
  role: text().notNull(),
  phone: text().notNull(),
  email: text().notNull(),
  colour: text().notNull(),
  summary: text().notNull(),
});

export const clientFacts = pgTable("client_facts", {
  id: serial().primaryKey(),
  clientId: text("client_id").notNull().references(() => clients.id),
  label: text().notNull(),
  value: text().notNull(),
});

export const pastProblems = pgTable("past_problems", {
  id: serial().primaryKey(),
  clientId: text("client_id").notNull().references(() => clients.id),
  happenedOn: date("happened_on").notNull(),
  problem: text().notNull(),
  fix: text().notNull(),
});

export const systems = pgTable("systems", {
  id: text().primaryKey(),
  position: integer().notNull(),
  name: text().notNull(),
  kind: text().$type<SystemKind>().notNull(),
  does: text().notNull(),
  note: text().notNull(),
  lastCheckedAt: time("last_checked_at").notNull(),
});

export const clientSystems = pgTable(
  "client_systems",
  {
    clientId: text("client_id").notNull().references(() => clients.id),
    systemId: text("system_id").notNull().references(() => systems.id),
  },
  (table) => [primaryKey({ columns: [table.clientId, table.systemId] })],
);

export const incidents = pgTable("incidents", {
  id: integer().primaryKey(),
  systemId: text("system_id").notNull().references(() => systems.id),
  symptom: text().notNull(),
  /** What the simulated check will find. Never shown or sent to the AI before the check. */
  hiddenCause: text("hidden_cause").notNull(),
  /** Empty until a check finds the cause. */
  cause: text(),
  steps: jsonb().$type<string[]>().notNull(),
  updateMessage: text("update_message").notNull(),
  fixedMessage: text("fixed_message").notNull(),
  status: text().$type<"open" | "fixed">().notNull().default("open"),
  checkedAt: time("checked_at"),
  fixedAt: time("fixed_at"),
});

export const tickets = pgTable("tickets", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  clientId: text("client_id").notNull().references(() => clients.id),
  /** Decided by a person. Empty until then, so the ticket is not linked to any system. */
  category: text().$type<Category>(),
  /** What the AI thinks. It changes nothing until a person agrees. */
  proposedCategory: text("proposed_category").$type<Category>(),
  proposedReason: text("proposed_reason"),
  status: text().$type<"open" | "closed">().notNull().default("open"),
  unread: boolean().notNull().default(false),
  /** "close": the client says it is solved. "promised": we still owe an answer. */
  nextStep: text("next_step").$type<"close" | "promised">(),
  nextStepNote: text("next_step_note"),
  dueAt: time("due_at"),
  dueNote: text("due_note"),
  /** True when the problem is fixed but the client has not been told. */
  fixNotice: boolean("fix_notice").notNull().default(false),
}, (table) => [unique().on(table.clientId)]);

export const messages = pgTable("messages", {
  id: serial().primaryKey(),
  ticketId: integer("ticket_id").notNull().references(() => tickets.id),
  sender: text().$type<"client" | "support">().notNull(),
  text: text().notNull(),
  sentAt: time("sent_at").notNull(),
});

export const drafts = pgTable("drafts", {
  ticketId: integer("ticket_id").primaryKey().references(() => tickets.id),
  text: text().notNull(),
  /** What was in the reply box before. Empty when there is nothing to undo. */
  previousText: text("previous_text"),
  source: text().$type<DraftSource>().notNull(),
  /** The ready text before the person changed it, to know if they had to correct it. */
  readyText: text("ready_text"),
  /** When a ready text was last put in the box. Typing does not change it. */
  writtenAt: time("written_at").notNull().defaultNow(),
});

export const suggestions = pgTable("suggestions", {
  ticketId: integer("ticket_id").primaryKey().references(() => tickets.id),
  cause: text().notNull(),
  reason: text().notNull(),
  steps: jsonb().$type<string[]>().notNull(),
  certainty: text().$type<Certainty>().notNull(),
  evidence: jsonb().$type<Evidence[]>().notNull(),
  createdAt: time("created_at").notNull(),
});

export const aiCalls = pgTable("ai_calls", {
  id: serial().primaryKey(),
  purpose: text().notNull(),
  model: text().notNull(),
  status: text().$type<"started" | "ok" | "error">().notNull(),
  milliseconds: integer(),
  createdAt: time("created_at").notNull().defaultNow(),
});

/** What people did with the work of the AI: used it as it was, or changed it. */
export const decisions = pgTable("decisions", {
  id: serial().primaryKey(),
  about: text().$type<"category" | "draft">().notNull(),
  outcome: text().$type<"accepted" | "changed">().notNull(),
  /** Only for categories: what the AI said, and what the person chose. */
  aiValue: text("ai_value"),
  personValue: text("person_value"),
  createdAt: time("created_at").notNull().defaultNow(),
});

// Relations let us read a ticket together with its client, messages and so on.
export const clientRelations = relations(clients, ({ many }) => ({
  facts: many(clientFacts),
  pastProblems: many(pastProblems),
  systems: many(clientSystems),
}));
export const clientFactRelations = relations(clientFacts, ({ one }) => ({
  client: one(clients, { fields: [clientFacts.clientId], references: [clients.id] }),
}));
export const pastProblemRelations = relations(pastProblems, ({ one }) => ({
  client: one(clients, { fields: [pastProblems.clientId], references: [clients.id] }),
}));
export const clientSystemRelations = relations(clientSystems, ({ one }) => ({
  client: one(clients, { fields: [clientSystems.clientId], references: [clients.id] }),
  system: one(systems, { fields: [clientSystems.systemId], references: [systems.id] }),
}));
export const systemRelations = relations(systems, ({ many }) => ({
  incidents: many(incidents),
}));
export const incidentRelations = relations(incidents, ({ one }) => ({
  system: one(systems, { fields: [incidents.systemId], references: [systems.id] }),
}));
export const ticketRelations = relations(tickets, ({ one, many }) => ({
  client: one(clients, { fields: [tickets.clientId], references: [clients.id] }),
  messages: many(messages),
  draft: one(drafts),
  suggestion: one(suggestions),
}));
export const messageRelations = relations(messages, ({ one }) => ({
  ticket: one(tickets, { fields: [messages.ticketId], references: [tickets.id] }),
}));
export const draftRelations = relations(drafts, ({ one }) => ({
  ticket: one(tickets, { fields: [drafts.ticketId], references: [tickets.id] }),
}));
export const suggestionRelations = relations(suggestions, ({ one }) => ({
  ticket: one(tickets, { fields: [suggestions.ticketId], references: [tickets.id] }),
}));
