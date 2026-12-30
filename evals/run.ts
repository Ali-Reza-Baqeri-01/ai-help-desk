// Measures the real AI on the cases in cases.json. Run it with "npm run eval".
// It uses its own small database, needs a key in .env, and costs a few cents.
import { mkdirSync, writeFileSync } from "node:fs";
import { openRouter } from "@/ai/client";
import { findSolution, proposeCategory } from "@/ai/helper";
import * as t from "@/db/schema";
import type { Category } from "@/db/schema";
import { seed } from "@/db/seed";
import type { Db } from "@/db/types";
import { getTicket } from "@/lib/desk";
import { checkSystem } from "@/lib/systems";
import { receiveMessage, setCategory } from "@/lib/tickets";
import { newDatabase } from "../tests/database";
import cases from "./cases.json";

type Case = {
  id: number;
  group: string;
  client: string;
  message: string;
  /** Every category a reasonable person could choose. */
  category: string[];
  /** The system that causes the problem, or null when none of ours does. */
  system: string | null;
  unknown?: boolean;
  check?: string;
};
type Score = { name: string; right: boolean };

const model = process.env.AI_MODEL || "google/gemini-3.5-flash-lite";
const key = process.env.OPENROUTER_API_KEY;
if (!key) throw new Error("Put OPENROUTER_API_KEY in .env first.");
const options = { ai: openRouter(key, model), dailyLimit: Infinity };

async function runCase(db: Db, test: Case) {
  await db.delete(t.aiCalls);
  await seed(db);
  if (test.check) await checkSystem(db, test.check, new Date(Date.now() - 60_000));
  const scores: Score[] = [];
  let answer = "no answer";

  try {
    const id = await receiveMessage(db, test.client, test.message);
    await proposeCategory(db, id, options);
    const proposed = (await getTicket(db, id))!.proposedCategory;
    scores.push({ name: "Right kind of problem", right: test.category.includes(proposed ?? "") });

    // The person corrects a wrong category, so a mistake is counted only once.
    await setCategory(db, id, (test.category.includes(proposed ?? "") ? proposed : test.category[0]) as Category);
    await findSolution(db, id, options);

    const note = (await getTicket(db, id))!.suggestion!;
    const blamed = note.evidence.filter((fact) => fact.id.startsWith("incident:")).map((fact) => fact.id.slice(9));
    if (test.system) {
      scores.push({ name: "Finds the system that causes it", right: blamed.includes(test.system) });
    } else {
      scores.push({ name: "Does not blame a system without reason", right: blamed.length === 0 });
    }
    if (test.unknown) scores.push({ name: "Says when it does not know", right: note.certainty === "unknown" });
    if (test.check) scores.push({ name: "Says confirmed after our check", right: note.certainty === "confirmed" });
    answer = `${proposed} | ${note.certainty} | ${note.cause} (${note.evidence.map((fact) => fact.id).join(", ")})`;
  } catch (error) {
    scores.push({ name: "Gives an answer", right: false });
    answer = String(error);
  }

  const calls = await db.select().from(t.aiCalls);
  scores.push({ name: "Follows our format at the first try", right: calls.every((call) => call.status === "ok") });
  return { test, scores, answer, milliseconds: calls.map((call) => call.milliseconds ?? 0) };
}

async function main() {
  const queue = [...(cases as Case[])];
  const results: Awaited<ReturnType<typeof runCase>>[] = [];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      const db = await newDatabase();
      for (let test = queue.shift(); test; test = queue.shift()) results.push(await runCase(db, test));
    }),
  );
  results.sort((a, b) => a.test.id - b.test.id);

  const totals = new Map<string, { right: number; all: number }>();
  for (const { name, right } of results.flatMap((result) => result.scores)) {
    const total = totals.get(name) ?? { right: 0, all: 0 };
    totals.set(name, { right: total.right + Number(right), all: total.all + 1 });
  }
  const times = results.flatMap((result) => result.milliseconds).sort((a, b) => a - b);
  const wrong = results.filter((result) => result.scores.some((score) => !score.right));
  const date = new Date().toISOString().slice(0, 16).replace("T", " ");

  const report = [
    `# AI score, ${date} UTC`, "",
    `Model: \`${model}\`. Cases: ${results.length}. Half of the AI answers came in under ${(times[Math.floor(times.length / 2)] / 1000).toFixed(1)} seconds.`, "",
    "| What we measure | Score |", "|---|---|",
    ...[...totals].map(([name, { right, all }]) => `| ${name} | ${right} of ${all} |`), "",
    `## Cases with a mistake: ${wrong.length}`, "",
    ...wrong.map(({ test, scores, answer }) =>
      `- **Case ${test.id}** (${test.group}): "${test.message}"\n  - Wrong: ${scores.filter((s) => !s.right).map((s) => s.name).join(", ")}\n  - AI: ${answer}`),
    "",
  ].join("\n");

  mkdirSync("evals/results", { recursive: true });
  writeFileSync(`evals/results/${date.replace(/[ :]/g, "-")}.md`, report);
  console.log(report);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
