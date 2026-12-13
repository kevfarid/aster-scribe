import "server-only";

import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

/**
 * Model adapter. The Vercel AI SDK already abstracts vendors; this function is
 * the single place that decides which one is used, driven by environment.
 */
export function getDocumentModel(): LanguageModel {
  const provider = process.env.AI_PROVIDER ?? "openai";
  const modelId = process.env.AI_MODEL ?? "gpt-4.1-mini";

  switch (provider) {
    case "openai": {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");
      return createOpenAI({ apiKey })(modelId);
    }
    default:
      throw new Error(`Unsupported AI_PROVIDER "${provider}".`);
  }
}
