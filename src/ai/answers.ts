// The shape of the AI's answers, and the checks they must pass.
import { z } from "zod";
import { CATEGORIES } from "@/db/schema";
import type { Fact } from "./facts";

export const solutionShape = z.object({
  cause: z.string().describe("The likely cause, in one short sentence without technical words"),
  reason: z.string().describe("Why, in one or two short sentences, using only the facts"),
  steps: z.array(z.string()).describe("One to four short steps for the support person"),
  certainty: z.enum(["confirmed", "likely", "possible", "unknown"]),
  evidence: z.array(z.string()).describe("The IDs of the facts you used, copied exactly"),
});
export type Solution = z.infer<typeof solutionShape>;

export const draftShape = z.object({
  text: z.string().describe("The message to the client"),
});

export const categoryShape = z.object({
  category: z.enum(CATEGORIES),
  reason: z.string().describe("Why, in one short sentence for the support person. Explain, do not repeat the message"),
  says_solved: z.boolean().describe("True only if the client says that the problem is solved"),
});

/** The AI answered, but the answer breaks one of our rules. */
export class BadAnswer extends Error {}

function read<T>(shape: z.ZodType<T>, raw: string): T {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new BadAnswer("The answer is not JSON.");
  }
  const result = shape.safeParse(json);
  if (!result.success) throw new BadAnswer(`The answer has the wrong shape: ${result.error.message}`);
  return result.data;
}

export function checkCategory(raw: string) {
  const answer = read(categoryShape, raw);
  if (!answer.reason.trim()) throw new BadAnswer("The reason is empty.");
  return answer;
}

export function checkSolution(raw: string, facts: Fact[], confirmedFactId: string | null): Solution {
  const answer = read(solutionShape, raw);
  const evidence = [...new Set(answer.evidence)];

  if (!answer.cause.trim() || !answer.reason.trim()) throw new BadAnswer("The cause or the reason is empty.");
  if (answer.steps.length < 1 || answer.steps.length > 6) throw new BadAnswer("The number of steps is wrong.");

  const unknownId = evidence.find((id) => !facts.some((fact) => fact.id === id));
  if (unknownId) throw new BadAnswer(`The answer uses a fact that was not sent: ${unknownId}`);
  if (evidence.length === 0 && answer.certainty !== "unknown") throw new BadAnswer("The answer names no facts.");

  // Only a check can confirm a cause, so the AI cannot decide this by itself.
  const isConfirmed = confirmedFactId !== null && evidence.includes(confirmedFactId);
  const certainty = answer.certainty === "confirmed" && !isConfirmed ? "likely" : answer.certainty;

  return { ...answer, evidence, certainty };
}

/** "otherClients" are names that must never appear, because the draft goes to a different client. */
export function checkDraft(raw: string, otherClients: string[]) {
  const text = read(draftShape, raw).text.trim();
  if (!text) throw new BadAnswer("The draft is empty.");
  if (text.length > 1500) throw new BadAnswer("The draft is too long.");
  const leaked = otherClients.find((name) => text.toLowerCase().includes(name.toLowerCase()));
  if (leaked) throw new BadAnswer("The draft names another client.");
  return text;
}
