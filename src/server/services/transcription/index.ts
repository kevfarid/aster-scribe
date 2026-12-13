import "server-only";

import { MOCK_MODE } from "@/lib/env";
import { DeepgramProvider } from "./deepgram";
import { MockTranscriptionProvider } from "./mock";
import type { TranscriptionProvider } from "./types";

export type { TranscriptionProvider, TranscriptionResult } from "./types";

/** Select the transcription adapter from the environment. */
export function getTranscriptionProvider(): TranscriptionProvider {
  const key = process.env.DEEPGRAM_API_KEY;
  let choice = process.env.TRANSCRIPTION_PROVIDER?.split("#")[0].trim() || (key ? "deepgram" : "mock");
  // Demo mode without a Deepgram key falls back to synthetic transcripts.
  if (choice === "deepgram" && !key && MOCK_MODE) choice = "mock";
  if (choice === "mock") {
    if (process.env.NODE_ENV === "production" && !MOCK_MODE && process.env.ALLOW_MOCK_TRANSCRIPTION !== "true") {
      throw new Error("Mock transcription is disabled in production. Set DEEPGRAM_API_KEY.");
    }
    return new MockTranscriptionProvider();
  }
  if (!key) throw new Error("DEEPGRAM_API_KEY is not configured.");
  return new DeepgramProvider(key, process.env.DEEPGRAM_MODEL ?? "nova-3");
}
