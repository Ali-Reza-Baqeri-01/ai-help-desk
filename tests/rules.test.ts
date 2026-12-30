import { describe, expect, it } from "vitest";
import { buildOverview, isAbout, joinNames, type RuleSystem, type RuleTicket } from "@/lib/rules";
import { romeTime } from "@/lib/time";

const ticket = (changes: Partial<RuleTicket> = {}): RuleTicket => ({
  id: 1, clientName: "Anna Test", systemIds: ["st"], category: "storage", proposedCategory: null, status: "open",
  nextStep: null, nextStepNote: null, dueAt: null, dueNote: null, fixNotice: false,
  lastMessage: { sender: "client", text: "Help!", sentAt: romeTime("2026-12-28", "10:00") },
  ...changes,
});

const system = (changes: Partial<RuleSystem> = {}, incident: Partial<NonNullable<RuleSystem["incident"]>> = {}): RuleSystem => ({
  id: "st", name: "Storage", kind: "storage",
  incident: { status: "open", symptom: "It is slow.", cause: null, steps: ["Replace the disk."], ...incident },
  ...changes,
});

const fromSupport = { sender: "support" as const, text: "I'll look.", sentAt: romeTime("2026-12-28", "10:00") };
const titles = (tickets: RuleTicket[], systems: RuleSystem[] = []) =>
  buildOverview(tickets, systems).todo.map((item) => item.title);

describe("which system a ticket is about", () => {
  it("needs both the system and the kind of problem to fit", () => {
    expect(isAbout(ticket(), system())).toBe(true);
    expect(isAbout(ticket({ category: "email" }), system())).toBe(false);
    expect(isAbout(ticket({ systemIds: ["other"] }), system())).toBe(false);
  });
});

describe("overview rules", () => {
  it("1. shows the incident, not the ticket", () => {
    expect(titles([ticket({ fixNotice: true, nextStep: "close" })], [system()])).toEqual(["Check Storage"]);
  });
  it("2. asks to tell the client it is fixed", () => {
    expect(titles([ticket({ fixNotice: true, nextStep: "close" })], [system({}, { status: "fixed" })]))
      .toEqual(["Tell Anna it is fixed"]);
  });
  it("3. asks to close a solved ticket", () => {
    expect(titles([ticket({ nextStep: "close" })])).toEqual(["Close Anna's ticket"]);
  });
  it("4. remembers a promise, with the day", () => {
    const { todo } = buildOverview([ticket({ nextStep: "promised", nextStepNote: "Check email", lastMessage: fromSupport })], []);
    expect(todo).toMatchObject([{ title: "Check email", reason: "You promised an answer on Monday." }]);
  });
  it("5. asks to reply when the client wrote last", () => {
    expect(titles([ticket()])).toEqual(["Reply to Anna"]);
  });
  it("6. otherwise waits for the client", () => {
    const overview = buildOverview([ticket({ lastMessage: fromSupport })], []);
    expect(overview.todo).toEqual([]);
    expect(overview.waiting).toHaveLength(1);
  });
  it("asks a person to sort a new message before anything else", () => {
    const sorted = buildOverview([ticket({ category: null, proposedCategory: "storage" })], [system()]);
    expect(sorted.todo[1]).toMatchObject({ title: "Sort Anna's message", reason: "AI thinks it is about: Files and storage. Do you agree?" });
    expect(titles([ticket({ category: null })])).toEqual(["Sort Anna's message"]);
  });
  it("puts closed tickets under done", () => {
    const overview = buildOverview([ticket({ status: "closed" })], []);
    expect(overview).toMatchObject({ todo: [], waiting: [], done: [{ ticketId: 1 }] });
  });
});

describe("overview order", () => {
  it("puts deadlines first, then the most clients, then rules 2 to 5", () => {
    const systems = [
      system({ id: "a", name: "A" }), system({ id: "b", name: "B" }),
      system({ id: "c", name: "C", kind: "vpn" }),
    ];
    const tickets = [
      ticket({ id: 1, systemIds: [], category: "other" }),
      ticket({ id: 2, systemIds: [], category: "other", nextStep: "promised", nextStepNote: "Promise" }),
      ticket({ id: 3, systemIds: ["a"] }),
      ticket({ id: 4, systemIds: ["b"] }), ticket({ id: 5, systemIds: ["b"] }),
      ticket({ id: 6, systemIds: ["c"], category: "remote_access", dueAt: romeTime("2026-12-30", "10:00") }),
    ];
    expect(titles(tickets, systems)).toEqual(["Check C", "Check B", "Check A", "Promise", "Reply to Anna"]);
    expect(buildOverview(tickets, systems).todo.map((item) => item.tag))
      .toEqual(["Before 10:00", "2 clients", undefined, undefined, undefined]);
  });
});

it("joins names", () => {
  expect(joinNames(["Elena"])).toBe("Elena");
  expect(joinNames(["Elena", "Davide", "Marta"])).toBe("Elena, Davide and Marta");
});
