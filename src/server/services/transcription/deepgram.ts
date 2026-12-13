import "server-only";

import type { TranscriptSegment } from "@/lib/types";
import type { TranscriptionInput, TranscriptionProvider, TranscriptionResult } from "./types";

interface DeepgramUtterance {
  start: number;
  end: number;
  speaker?: number;
  transcript: string;
}

interface DeepgramResponse {
  metadata?: { duration?: number };
  results?: {
    utterances?: DeepgramUtterance[];
    channels?: { detected_language?: string; alternatives?: { transcript?: string }[] }[];
  };
}

export class DeepgramProvider implements TranscriptionProvider {
  readonly name = "deepgram:nova-3";

  constructor(
    private readonly apiKey: string,
    private readonly model = "nova-3",
  ) {}

  async transcribe({ audio, mimeType, language }: TranscriptionInput): Promise<TranscriptionResult> {
    const params = new URLSearchParams({
      model: this.model,
      language, // "en" | "es" | "multi" (Nova-3 code-switching)
      diarize: "true",
      utterances: "true",
      punctuate: "true",
      smart_format: "true",
    });

    const res = await fetch(`https://api.deepgram.com/v1/listen?${params}`, {
      method: "POST",
      headers: {
        Authorization: `Token ${this.apiKey}`,
        "Content-Type": mimeType.split(";")[0] || "audio/webm",
      },
      body: audio,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Deepgram request failed (${res.status}): ${detail.slice(0, 300)}`);
    }

    const json = (await res.json()) as DeepgramResponse;
    const segments: TranscriptSegment[] = (json.results?.utterances ?? [])
      .filter((u) => u.transcript.trim().length > 0)
      .map((u) => ({
        speaker: u.speaker ?? 0,
        start: Math.round(u.start * 100) / 100,
        end: Math.round(u.end * 100) / 100,
        text: u.transcript.trim(),
      }));

    const channel = json.results?.channels?.[0];
    const fullText =
      segments.map((s) => s.text).join(" ") || channel?.alternatives?.[0]?.transcript || "";

    return {
      provider: this.name,
      language: channel?.detected_language ?? (language === "multi" ? null : language),
      segments,
      fullText,
      durationSeconds: json.metadata?.duration ? Math.round(json.metadata.duration) : null,
    };
  }
}
