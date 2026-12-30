import { beforeEach, describe, expect, it } from "vitest";
import { draftMessage, findSolution, proposeCategory } from "@/ai/helper";
import { sampleAi } from "@/ai/samples";
import { seed } from "@/db/seed";
import type { Db } from "@/db/types";
import { getAgreement, getOverview, getSystems, getTicket, loadDesk } from "@/lib/desk";
import { checkSystem, draftUpdate, markAsFixed, reopenIncident } from "@/lib/systems";
import { receiveMessage, saveDraft, sendMessage, setCategory, setTicketStatus, undoDraft, writeDraft } from "@/lib/tickets";
import { romeTime } from "@/lib/time";
import { testDatabase, ticketOf } from "./database";

let db: Db;
beforeEach(async () => { db = await testDatabase(); });

const overview = async () => getOverview(await loadDesk(db));
const todoTitles = async () => (await overview()).todo.map((item) => item.title);
const ticket = async (id: number) => (await getTicket(db, id))!;

it("starts with four things to do, like the design", async () => {
  expect(await todoTitles()).toEqual([
    "Check VPN server 1", "Check Storage server 2", "Close Sara's ticket", "Check Luca's email settings",
  ]);
  expect((await overview()).waiting.map((item) => item.name)).toEqual(["Paolo Ferri"]);
});

it("does not list Davide under the VPN problem, although he uses the VPN", async () => {
  const vpn = getSystems(await loadDesk(db)).find((system) => system.id === "vpn1")!;
  expect(vpn.reportedBy.map((client) => client.name)).toEqual(["Marta Rinaldi"]);
});

it("tells the whole storage story", async () => {
  const options = { ai: sampleAi, dailyLimit: 0 };

  // Elena's note mentions Davide, and is not certain.
  await findSolution(db, ticketOf.elena, options);
  let elena = await ticket(ticketOf.elena);
  expect(elena.suggestion).toMatchObject({ certainty: "possible", isOld: false });
  expect(elena.suggestion!.reason).toContain("Davide");

  // The check finds the cause, so the old note is marked as old and a new one is confirmed.
  expect(await checkSystem(db, "st2", new Date(Date.now() + 1000))).toEqual([ticketOf.elena, ticketOf.davide]);
  expect((await ticket(ticketOf.elena)).suggestion?.isOld).toBe(true);
  await findSolution(db, ticketOf.elena, options);
  elena = await ticket(ticketOf.elena);
  expect(elena.suggestion).toMatchObject({ certainty: "confirmed" });

  // One click prepares a message for both clients.
  await draftUpdate(db, "st2");
  expect((await ticket(ticketOf.davide)).draft?.text).toMatch(/^Hi Davide, we found the cause/);
  await sendMessage(db, ticketOf.elena, "We are replacing a disk.");

  // Fixed: both clients must be told.
  await markAsFixed(db, "st2");
  expect(await todoTitles()).toEqual([
    "Check VPN server 1", "Tell Elena it is fixed", "Tell Davide it is fixed",
    "Close Sara's ticket", "Check Luca's email settings",
  ]);
  for (const id of [ticketOf.elena, ticketOf.davide]) {
    await sendMessage(db, id, (await ticket(id)).draft!.text);
    await setTicketStatus(db, id, "closed");
  }
  expect(await todoTitles()).toEqual(["Check VPN server 1", "Close Sara's ticket", "Check Luca's email settings"]);
  expect((await overview()).done).toHaveLength(2);
});

it("takes the 'it is fixed' drafts away when the problem comes back", async () => {
  await saveDraft(db, ticketOf.elena, "My own words");
  await markAsFixed(db, "st2");
  await reopenIncident(db, "st2");
  expect((await ticket(ticketOf.elena)).draft?.text).toBe("My own words");
  expect(await todoTitles()).toContain("Check Storage server 2");
});

it("needs a check before writing to the clients", async () => {
  await expect(draftUpdate(db, "st2")).rejects.toThrow("Check the system");
});

describe("a new message, with a person in charge", () => {
  const options = { ai: sampleAi, dailyLimit: 0 };
  const reporters = async () =>
    getSystems(await loadDesk(db)).find((system) => system.id === "st2")!.reportedBy.map((client) => client.name);

  it("joins the storage problem only after a person agrees", async () => {
    const id = await receiveMessage(db, "giulia", "My invoices won't save in the shared folder.");
    await proposeCategory(db, id, options);
    expect((await ticket(id)).proposal).toMatchObject({ category: "storage", problemOn: "Storage server 2" });
    expect(await reporters()).toEqual(["Elena Conti", "Davide Greco"]);
    expect(await todoTitles()).toContain("Sort Giulia's message");

    await setCategory(db, id, "storage");
    expect(await reporters()).toEqual(["Elena Conti", "Davide Greco", "Giulia Bianchi"]);
    expect(await todoTitles()).not.toContain("Sort Giulia's message");
    expect(await getAgreement(db)).toEqual({ accepted: 1, changed: 0 });
  });

  it("follows the person when they do not agree, and remembers it", async () => {
    const id = await receiveMessage(db, "matteo", "I can't open the file from home");
    await proposeCategory(db, id, options);
    await setCategory(db, id, "other");
    expect(await ticket(id)).toMatchObject({ category: "other", proposal: null, system: null });
    expect(await getAgreement(db)).toEqual({ accepted: 0, changed: 1 });
  });

  it("adds a second message to the same ticket and opens it again", async () => {
    await setTicketStatus(db, ticketOf.sara, "closed");
    expect(await receiveMessage(db, "sara", "The printer is offline again.")).toBe(ticketOf.sara);
    await proposeCategory(db, ticketOf.sara, options);
    expect(await ticket(ticketOf.sara)).toMatchObject({ status: "open", unread: true, category: "device", proposal: null });
  });

  it("can close a ticket when the client says it works, but does not close it by itself", async () => {
    await receiveMessage(db, "paolo", "It works now, thanks!");
    await proposeCategory(db, ticketOf.paolo, options);
    expect(await ticket(ticketOf.paolo)).toMatchObject({ status: "open", nextStep: "close", proposal: null });
  });

  it("counts if an AI draft was sent as it was, or changed", async () => {
    const text = await draftMessage(db, ticketOf.paolo, "reply", options);
    await sendMessage(db, ticketOf.paolo, text);
    await draftMessage(db, ticketOf.luca, "reply", options);
    await saveDraft(db, ticketOf.luca, "Something better");
    await sendMessage(db, ticketOf.luca, "Something better");
    expect(await getAgreement(db)).toEqual({ accepted: 1, changed: 1 });
  });
});

describe("replies", () => {
  it("brings back the person's own text with Undo", async () => {
    await saveDraft(db, ticketOf.paolo, "Dear Paolo");
    await writeDraft(db, ticketOf.paolo, "AI text", "ai");
    await saveDraft(db, ticketOf.paolo, "AI text, edited");
    expect(await undoDraft(db, ticketOf.paolo)).toBe("Dear Paolo");
  });
  it("reopens a closed ticket, and a kept promise leaves the list", async () => {
    await setTicketStatus(db, ticketOf.luca, "closed");
    await sendMessage(db, ticketOf.luca, "Your settings are correct now.");
    expect((await ticket(ticketOf.luca)).status).toBe("open");
    expect(await todoTitles()).not.toContain("Check Luca's email settings");
  });
});

it("never puts the story in the future, and a reset brings it back", async () => {
  const early = romeTime("2027-03-10", "07:00");
  await seed(db, early);
  const { tickets } = await loadDesk(db);
  expect(tickets.every((row) => row.lastMessage.sentAt < early)).toBe(true);
  expect((await ticket(ticketOf.sara)).client.pastProblems[0].happenedOn).toBe("2027-03-07");
});
