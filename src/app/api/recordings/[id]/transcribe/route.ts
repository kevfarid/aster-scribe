import { NextResponse } from "next/server";
import { uuid } from "@/lib/schemas";
import type { Recording, Session } from "@/lib/types";
import { getUserForApi } from "@/server/auth";
import { downloadRecording, isOwnedRecordingPath } from "@/server/services/recording";
import { getTranscriptionProvider } from "@/server/services/transcription";

export const maxDuration = 300;

export async function POST(_req: Request, ctx: RouteContext<"/api/recordings/[id]/transcribe">) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, user } = auth;

  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const { data: recording } = await supabase.from("recordings").select("*").eq("id", id).maybeSingle<Recording>();
  if (!recording) return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  if (!isOwnedRecordingPath(recording.storage_path, user.id, recording.session_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: session } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", recording.session_id)
    .maybeSingle<Session>();
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (!session.consent_obtained_at) {
    return NextResponse.json({ error: "Patient consent has not been recorded for this session." }, { status: 409 });
  }

  await supabase.from("recordings").update({ status: "transcribing", error: null }).eq("id", id);

  try {
    const provider = getTranscriptionProvider();
    const audio = await downloadRecording(supabase, recording.storage_path);
    let result = await provider.transcribe({ audio, mimeType: recording.mime_type, language: session.language });
    // Nothing recognised in a single-language session: the consultation may be in the other
    // language, so retry once with English + Spanish code-switching.
    if (!result.fullText.trim() && session.language !== "multi") {
      result = await provider.transcribe({ audio, mimeType: recording.mime_type, language: "multi" });
    }
    if (!result.fullText.trim()) {
      throw new Error(
        "No speech was detected in this recording. Check that the right microphone is selected and not muted, and that the session language matches the consultation, then record again.",
      );
    }

    // Replace any earlier transcript of this recording (retry).
    await supabase.from("transcripts").delete().eq("recording_id", id);
    const { data: transcript, error } = await supabase
      .from("transcripts")
      .insert({
        session_id: session.id,
        recording_id: id,
        provider: result.provider,
        language: result.language,
        segments: result.segments,
        // First speaker is usually the clinician; the clinician can relabel.
        speaker_labels: { "0": "Clinician", "1": "Patient" },
        full_text: result.fullText,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("recordings").update({ status: "transcribed" }).eq("id", id);
    if (session.status === "draft" || session.status === "recorded") {
      await supabase.from("sessions").update({ status: "transcribed" }).eq("id", session.id);
    }

    return NextResponse.json({ transcript });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transcription failed";
    console.error("[transcribe]", message);
    await supabase.from("recordings").update({ status: "failed", error: message.slice(0, 500) }).eq("id", id);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
