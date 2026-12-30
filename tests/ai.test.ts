import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkSolution } from "@/ai/answers";
import type { AiClient } from "@/ai/client";
import { collectFacts } from "@/ai/facts";
import { draftMessage, findSolution } from "@/ai/helper";
import { hidePrivateDetails } from "@/ai/hide";
import { sampleAi } from "@/ai/samples";
import * as t from "@/db/schema";
import type { Db } from "@/db/types";
import { getTicket, loadDesk } from "@/lib/desk";
import { checkSystem } from "@/lib/systems";
import { setCategory } from "@/lib/tickets";
import { testDatabase, ticketOf } from "./database";

const facts = [
  { id: "message:1", label: "Message", text: "It is slow" },
  { id: "incident:st2", label: "Problem", text: "Disk failing" },
];
const answer = (changes = {}) => JSON.stringify({
  cause: "Slow server", reason: "Two reports", steps: ["Check it"], certainty: "likely", evidence: ["message:1"], ...changes,
});

/** Pretends to be the real AI service and gives these answers in order. */
const pretendAi = (...answers: string[]): AiClient & { ask: ReturnType<typeof vi.fn> } => ({
  model: "pretend", isReal: true, ask: vi.fn(async () => answers.shift() ?? "{}"),
});

describe("hiding private details", () => {
  it("hides emails, phone numbers and passwords", () => {
    expect(hidePrivateDetails("Write to a.b@test.example or +39 011 555 0127, my password is Blue42!"))
      .toBe("Write to [email hidden] or [phone hidden], my password is [hidden]");
  });
  it("keeps normal text", () => {
    const text = "I changed my password yesterday. It stops at 99% since 08:50 on 14 computers.";
    expect(hidePrivateDetails(text)).toBe(text);
  });
});

describe("checking an answer", () => {
  it("rejects text that is not JSON, or has the wrong shape", () => {
    expect(() => checkSolution("Sure! Here it is", facts, null)).toThrow("not JSON");
    expect(() => checkSolution(answer({ certainty: "100%" }), facts, null)).toThrow("wrong shape");
  });
  it("rejects a fact that was not sent", () => {
    expect(() => checkSolution(answer({ evidence: ["ticket:99"] }), facts, null)).toThrow("not sent: ticket:99");
  });
  it("rejects a cause without any facts, but accepts 'unknown'", () => {
    expect(() => checkSolution(answer({ evidence: [] }), facts, null)).toThrow("names no facts");
    expect(checkSolution(answer({ evidence: [], certainty: "unknown" }), facts, null).certainty).toBe("unknown");
  });
  it("allows 'confirmed' only when a check found the cause and the answer uses it", () => {
    const confirmed = answer({ certainty: "confirmed", evidence: ["incident:st2"] });
    expect(checkSolution(confirmed, facts, "incident:st2").certainty).toBe("confirmed");
    expect(checkSolution(confirmed, facts, null).certainty).toBe("likely");
    expect(checkSolution(answer({ certainty: "confirmed" }), facts, "incident:st2").certainty).toBe("likely");
  });
});

describe("with the database", () => {
  let db: Db;
  beforeEach(async () => { db = await testDatabase(); });
  const factsOf = async (id: number) => collectFacts((await getTicket(db, id))!, await loadDesk(db));

  it("gives Elena's ticket the facts about Davide, and nothing private", async () => {
    const all = await factsOf(ticketOf.elena);
    expect(all.map((fact) => fact.id)).toEqual(
      ["client", "message:1", "past:1", "system:st2", "incident:st2", "ticket:3"]);
    expect(JSON.stringify(all)).not.toMatch(/555|@/);
  });

  it("does not mention broken systems that do not fit the kind of problem", async () => {
    // Davide also uses the VPN, which has a problem, but his ticket is about storage.
    expect((await factsOf(ticketOf.davide)).map((fact) => fact.id)).not.toContain("incident:vpn1");
    await setCategory(db, ticketOf.davide, "device");
    expect((await factsOf(ticketOf.davide)).filter((fact) => /system|incident|ticket/.test(fact.id))).toEqual([]);
  });

  it("never tells the AI the cause before the check", async () => {
    expect(JSON.stringify(await factsOf(ticketOf.elena))).not.toContain("Disk 3");
    await checkSystem(db, "st2");
    expect(JSON.stringify(await factsOf(ticketOf.elena))).toContain("Disk 3");
  });

  it("asks again after a bad answer, then saves the good one", async () => {
    const ai = pretendAi("oops", answer({ evidence: ["ticket:3"] }));
    await findSolution(db, ticketOf.elena, { ai, dailyLimit: 10 });
    expect(ai.ask).toHaveBeenCalledTimes(2);
    expect((await getTicket(db, ticketOf.elena))!.suggestion?.evidence).toEqual([{ id: "ticket:3", label: "Davide Greco's ticket" }]);
    expect((await db.select().from(t.aiCalls)).map((call) => call.status)).toEqual(["error", "ok"]);
  });

  it("shows Davide on Elena's note even when the AI forgets him", async () => {
    const save = (evidence: string[]) =>
      findSolution(db, ticketOf.elena, { ai: pretendAi(answer({ evidence })), dailyLimit: 10 });
    await save(["system:st2"]);
    expect((await getTicket(db, ticketOf.elena))!.suggestion!.alsoReportedBy).toEqual([{ ticketId: 3, name: "Davide Greco" }]);
    // But not when the note is about something else.
    await save(["message:1"]);
    expect((await getTicket(db, ticketOf.elena))!.suggestion!.alsoReportedBy).toEqual([]);
  });

  it("gives up after two bad answers and changes nothing", async () => {
    await expect(findSolution(db, ticketOf.elena, { ai: pretendAi("x", "y"), dailyLimit: 10 })).rejects.toThrow("write the reply yourself");
    expect((await getTicket(db, ticketOf.elena))!.suggestion).toBeNull();
  });

  it("rejects a draft that names another client", async () => {
    const ai = pretendAi('{"text":"Hi Elena, Davide has the same problem."}', '{"text":"Hi Elena, we are checking."}');
    expect(await draftMessage(db, ticketOf.elena, "reply", { ai, dailyLimit: 10 })).toBe("Hi Elena, we are checking.");
  });

  it("stops at the daily limit", async () => {
    const ai = pretendAi('{"text":"Hi"}', '{"text":"Hi"}');
    await draftMessage(db, ticketOf.elena, "reply", { ai, dailyLimit: 1 });
    await expect(draftMessage(db, ticketOf.elena, "reply", { ai, dailyLimit: 1 })).rejects.toThrow("daily limit");
    expect(ai.ask).toHaveBeenCalledTimes(1);
  });

  it("has a valid sample answer for every client and button", async () => {
    const options = { ai: sampleAi, dailyLimit: 0 };
    for (const id of Object.values(ticketOf)) {
      await findSolution(db, id, options);
      for (const kind of ["reply", "info", "check"] as const) {
        expect(await draftMessage(db, id, kind, options)).not.toBe("");
      }
    }
  });
});
