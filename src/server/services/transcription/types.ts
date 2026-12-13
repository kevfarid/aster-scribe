import type { SessionLanguage, TranscriptSegment } from "@/lib/types";

export interface TranscriptionInput {
  audio: ArrayBuffer;
  mimeType: string;
  language: SessionLanguage;
}

export interface TranscriptionResult {
  provider: string;
  language: string | null;
  segments: TranscriptSegment[];
  fullText: string;
  durationSeconds: number | null;
}

/** Provider adapter: swap vendors without touching callers. */
export interface TranscriptionProvider {
  readonly name: string;
  transcribe(input: TranscriptionInput): Promise<TranscriptionResult>;
}
