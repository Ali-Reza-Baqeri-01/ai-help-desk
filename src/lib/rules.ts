// The rules of the help desk. This is normal code, not AI, so the result is
// always the same for the same data and easy to test.
import type { Category, SystemKind } from "@/db/schema";
import { clock, weekday } from "./time";

const KIND_FOR_CATEGORY: Partial<Record<Category, SystemKind>> = {
  storage: "storage",
  remote_access: "vpn",
};

export const CATEGORY_NAMES: Record<Category, string> = {
  storage: "Files and storage",
  remote_access: "VPN and remote access",
  email: "Email",
  account: "Password and login",
  device: "Computer or printer",
  other: "Something else",
};

export type RuleTicket = {
  id: number;
  clientName: string;
  systemIds: string[];
  category: Category | null;
  proposedCategory: Category | null;
  status: "open" | "closed";
  nextStep: "close" | "promised" | null;
  nextStepNote: string | null;
  dueAt: Date | null;
  dueNote: string | null;
  fixNotice: boolean;
  lastMessage: { sender: "client" | "support"; text: string; sentAt: Date };
};

export type RuleSystem = {
  id: string;
  name: string;
  kind: SystemKind;
  incident: { status: "open" | "fixed"; symptom: string; cause: string | null; steps: string[] } | null;
};

/** A ticket is about a system when the client uses it and the kind of problem fits. */
export const isAbout = (
  ticket: Pick<RuleTicket, "systemIds" | "category">,
  system: Pick<RuleSystem, "id" | "kind">,
) =>
  ticket.category !== null &&
  ticket.systemIds.includes(system.id) &&
  KIND_FOR_CATEGORY[ticket.category] === system.kind;

export type TodoAction =
  | { type: "check"; systemId: string }
  | { type: "open-system"; systemId: string }
  | { type: "close"; ticketId: number }
  | { type: "open-chat"; ticketId: number };

export type Todo = { key: string; title: string; tag?: string; reason: string; action: TodoAction };

export type Overview = {
  todo: Todo[];
  waiting: { ticketId: number; name: string; reason: string }[];
  done: { ticketId: number; name: string }[];
};

export const firstName = (name: string) => name.split(" ")[0];

/** ["Elena", "Davide", "Marta"] becomes "Elena, Davide and Marta". */
export const joinNames = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function buildOverview(tickets: RuleTicket[], systems: RuleSystem[]): Overview {
  const open = tickets.filter((ticket) => ticket.status === "open");
  const broken = systems.filter((system) => system.incident?.status === "open");

  const incidentTodos = broken
    .map((system) => {
      const affected = open.filter((ticket) => isAbout(ticket, system));
      const urgent = affected
        .filter((ticket) => ticket.dueAt)
        .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime())[0];
      return { system, affected, urgent };
    })
    // First the ones with a deadline, then the ones that affect the most clients.
    .sort((a, b) => {
      const dueA = a.urgent?.dueAt?.getTime() ?? Infinity;
      const dueB = b.urgent?.dueAt?.getTime() ?? Infinity;
      if (dueA !== dueB) return dueA < dueB ? -1 : 1;
      return b.affected.length - a.affected.length;
    })
    .map(({ system, affected, urgent }): Todo => {
      const { cause, symptom, steps } = system.incident!;
      const affects = affected.length
        ? `Affects ${joinNames(affected.map((ticket) => firstName(ticket.clientName)))}.`
        : "";
      return {
        key: `system-${system.id}`,
        title: cause ? steps[0].replace(/\.$/, "") : `Check ${system.name}`,
        tag: urgent
          ? `Before ${clock(urgent.dueAt!)}`
          : affected.length > 1 ? `${affected.length} clients` : undefined,
        reason: `${cause ?? symptom} ${urgent?.dueNote ?? affects}`.trim(),
        action: cause
          ? { type: "open-system", systemId: system.id }
          : { type: "check", systemId: system.id },
      };
    });

  // Each ticket uses the first rule that fits.
  const byRule: Record<"sort" | "tell" | "close" | "promised" | "reply", Todo[]> = {
    sort: [], tell: [], close: [], promised: [], reply: [],
  };
  const waiting: Overview["waiting"] = [];

  for (const ticket of open) {
    const name = firstName(ticket.clientName);
    const key = `ticket-${ticket.id}`;
    const openChat: TodoAction = { type: "open-chat", ticketId: ticket.id };
    const last = ticket.lastMessage;

    // A person must decide the category first: everything else depends on it.
    if (ticket.proposedCategory) {
      byRule.sort.push({
        key, title: `Sort ${name}'s message`, action: openChat,
        reason: `AI thinks it is about: ${CATEGORY_NAMES[ticket.proposedCategory]}. Do you agree?`,
      });
    } else if (ticket.category === null) {
      byRule.sort.push({
        key, title: `Sort ${name}'s message`, reason: "Choose what kind of problem it is.", action: openChat,
      });
    } else if (broken.some((system) => isAbout(ticket, system))) {
      continue; // The incident is already in the list.
    } else if (ticket.fixNotice) {
      byRule.tell.push({
        key, title: `Tell ${name} it is fixed`, reason: "The draft is ready in the chat.", action: openChat,
      });
    } else if (ticket.nextStep === "close") {
      byRule.close.push({
        key, title: `Close ${name}'s ticket`, reason: ticket.nextStepNote ?? "",
        action: { type: "close", ticketId: ticket.id },
      });
    } else if (ticket.nextStep === "promised") {
      byRule.promised.push({
        key, title: ticket.nextStepNote ?? `Answer ${name}`,
        reason: `You promised an answer on ${weekday(last.sentAt)}.`, action: openChat,
      });
    } else if (last.sender === "client") {
      byRule.reply.push({ key, title: `Reply to ${name}`, reason: last.text, action: openChat });
    } else {
      waiting.push({ ticketId: ticket.id, name: ticket.clientName, reason: `You wrote: ${last.text}` });
    }
  }

  return {
    todo: [...incidentTodos, ...byRule.sort, ...byRule.tell, ...byRule.close, ...byRule.promised, ...byRule.reply],
    waiting,
    done: tickets
      .filter((ticket) => ticket.status === "closed")
      .map((ticket) => ({ ticketId: ticket.id, name: ticket.clientName })),
  };
}
