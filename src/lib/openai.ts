import OpenAI from "openai";

let client: OpenAI | null = null;

export function getAiClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY no está configurada");

  client ??= new OpenAI({ apiKey });
  return client;
}

export const AI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

export function getAiConfig() {
  const apiKey = process.env.OPENAI_API_KEY ?? "";
  return {
    baseUrl: "https://api.openai.com/v1",
    model: AI_MODEL,
    hasKey: Boolean(apiKey),
    maskedKey: apiKey ? `${apiKey.slice(0, 5)}…${apiKey.slice(-4)}` : "No configurado",
  };
}
