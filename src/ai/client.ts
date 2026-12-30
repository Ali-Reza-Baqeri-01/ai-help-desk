import { z } from "zod";

export type AiRequest = {
  purpose: "category" | "solution" | "reply" | "info" | "check";
  system: string;
  user: string;
  shape: z.ZodType;
  /** Only used by the sample answers. */
  clientId: string;
  factIds: string[];
  newestMessage?: string;
};

/** Anything that can answer a request with JSON text: OpenRouter, or the samples. */
export type AiClient = { model: string; isReal: boolean; ask: (request: AiRequest) => Promise<string> };

export function openRouter(apiKey: string, model: string): AiClient {
  return {
    model,
    isReal: true,
    async ask({ purpose, system, user, shape }) {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          max_tokens: 1500,
          response_format: {
            type: "json_schema",
            json_schema: { name: purpose, strict: true, schema: jsonSchema(shape) },
          },
          provider: {
            // Only use providers that support the fixed JSON shape and do not keep our data.
            require_parameters: true,
            data_collection: "deny",
            // The most we accept to pay, in dollars for 1 million tokens.
            max_price: { prompt: 0.35, completion: 3 },
          },
        }),
      });
      if (!response.ok) throw new Error(`OpenRouter answered ${response.status}`);
      const data = await response.json();
      const text = data.choices?.[0]?.message?.content;
      if (typeof text !== "string") throw new Error("OpenRouter sent no text");
      return text;
    },
  };
}

function jsonSchema(shape: z.ZodType) {
  const schema = z.toJSONSchema(shape);
  delete schema.$schema;
  return schema;
}
