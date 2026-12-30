import "server-only";
import { openRouter } from "./client";
import type { AiOptions } from "./helper";
import { sampleAi } from "./samples";

/** The real AI when there is a key in .env, otherwise the sample answers. */
export function aiOptions(): AiOptions {
  const key = process.env.OPENROUTER_API_KEY;
  const model = process.env.AI_MODEL || "google/gemini-3.5-flash-lite";
  return {
    ai: key ? openRouter(key, model) : sampleAi,
    dailyLimit: Number(process.env.AI_DAILY_LIMIT) || 50,
  };
}
