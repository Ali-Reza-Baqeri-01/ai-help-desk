// Step 1 of "Find a solution": code collects the facts. The AI only explains them.
import type { TicketDetails } from "@/lib/desk";
import type { Desk } from "@/lib/desk";
import { isAbout } from "@/lib/rules";
import { shortDate, when } from "@/lib/time";
import { hidePrivateDetails } from "./hide";

export type Fact = {
  /** The AI must use this ID to say which fact it relied on. */
  id: string;
  /** Shown to the support person under the suggestion. */
  label: string;
  /** What the AI reads. */
  text: string;
};

export function collectFacts(ticket: TicketDetails, desk: Desk, now = new Date()): Fact[] {
  const facts: Fact[] = [];
  const add = (id: string, label: string, text: string) =>
    facts.push({ id, label, text: hidePrivateDetails(text) });

  const { client } = ticket;
  const at = (date: Date) => when(date, now);

  add("client", `About ${client.company}`,
    `${client.name}, ${client.role} at ${client.company}. ${client.facts.map((f) => `${f.label}: ${f.value}`).join(". ")}.`);

  ticket.messages.forEach((message, index) => {
    const who = message.sender === "client" ? ticket.firstName : "Support";
    add(`message:${index + 1}`, `${who}'s message, ${at(message.sentAt)}`, `${who} wrote at ${at(message.sentAt)}: ${message.text}`);
  });

  client.pastProblems.forEach((past, index) => {
    add(`past:${index + 1}`, `Past problem, ${shortDate(past.happenedOn)}`,
      `On ${shortDate(past.happenedOn)}: ${past.problem}. Result: ${past.fix}.`);
  });

  // When a person has decided the kind of problem, only the systems that fit it are sent.
  // Our tests showed that the AI likes to blame any broken system it hears about.
  const systems = desk.systems.filter((system) =>
    ticket.category ? isAbout(ticket, system) : ticket.systemIds.includes(system.id));

  for (const system of systems) {
    const { incident } = system;
    add(`system:${system.id}`, system.name,
      `${system.name} (${system.does}) is our own equipment, and ${ticket.firstName} uses it. ` +
      (incident?.status === "open" ? "It has an open problem." : "It has no known problem."));

    if (incident) {
      const cause = incident.cause ? `A check found the cause: ${incident.cause}` : "Nobody has checked it yet, so the cause is not known.";
      const state = incident.status === "fixed" ? "This problem is now fixed." : "This problem is still open.";
      add(`incident:${system.id}`, `Problem on ${system.name}`,
        `Problem on ${system.name}: ${incident.symptom} ${cause} ${state}` +
        (incident.cause && incident.status === "open" ? ` Planned steps: ${incident.steps.join(" ")}` : ""));
    }

    for (const other of desk.tickets) {
      if (other.id === ticket.id || other.status === "closed" || !isAbout(other, system)) continue;
      const complaint = other.messages.find((message) => message.sender === "client");
      if (!complaint) continue;
      add(`ticket:${other.id}`, `${other.clientName}'s ticket`,
        `${other.clientName}, another client who uses ${system.name}, wrote at ${at(complaint.sentAt)}: ${complaint.text}`);
    }
  }
  return facts;
}
