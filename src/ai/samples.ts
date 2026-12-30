// Sample answers written in advance. They let everybody try the app without a key,
// and they make the tests fast, free and always the same.
import data from "@/db/seed.json";
import type { AiClient } from "./client";
import type { Category } from "@/db/schema";
import type { Solution } from "./answers";

const CERTAINTY: Record<string, Solution["certainty"]> = { elena: "possible", luca: "possible" };

/** A very simple stand-in for the AI: it only looks for words. */
const WORDS: [Category, RegExp][] = [
  ["account", /password|log ?in|locked/i],
  ["remote_access", /vpn|from home|remote/i],
  ["email", /e-?mail|spam|inbox/i],
  ["device", /printer|print|screen|keyboard|laptop/i],
  ["storage", /folder|file|upload|save|pdf|document/i],
];

export const sampleAi: AiClient = {
  model: "sample answers",
  isReal: false,
  async ask({ purpose, clientId, factIds, newestMessage = "" }) {
    if (purpose === "category") {
      const category = WORDS.find(([, words]) => words.test(newestMessage))?.[0] ?? "other";
      return JSON.stringify({
        category, reason: "Sample answer, chosen by simple words in the message.",
        says_solved: /works (again|now)|solved/i.test(newestMessage),
      });
    }

    const client = data.clients.find((client) => client.id === clientId);
    const samples = client?.ai_examples;
    if (!samples) {
      return JSON.stringify(purpose === "solution"
        ? {
            cause: "There is no sample answer for this message", certainty: "unknown", evidence: [],
            reason: "The app is running with sample answers, which only cover the starting tickets.",
            steps: ["Add an OpenRouter key to .env to use the real AI."],
          }
        : { text: `Hi ${client?.name.split(" ")[0]}, thanks for telling us. I'm looking into it and will write back soon.` });
    }
    if (purpose === "reply") return JSON.stringify({ text: samples.reply });
    if (purpose === "info") return JSON.stringify({ text: samples.more_info });
    if (purpose === "check") return JSON.stringify({ text: samples.check });

    const { cause, why, steps } = samples.solution;
    const evidence = factIds.filter((id) => id === "message:1" || id.startsWith("ticket:"));
    return JSON.stringify({ cause, reason: why, steps, certainty: CERTAINTY[clientId] ?? "likely", evidence });
  },
};
