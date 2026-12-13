"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { registerRecordingSchema, sessionUpdateSchema, uuid } from "@/lib/schemas";
import type { Recording } from "@/lib/types";
import { requireUser } from "@/server/auth";
import { createPlaybackUrl, deleteRecordingObjects, isOwnedRecordingPath } from "@/server/services/recording";

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export async function createSession(formData?: FormData) {
  const { supabase } = await requireUser();
  const patientId = formData?.get("patientId");
  const parsedPatient = uuid.safeParse(patientId);

  let title = "New consultation";
  if (parsedPatient.success) {
    const { data: p } = await supabase.from("patients").select("full_name").eq("id", parsedPatient.data).maybeSingle();
    if (p) title = `Consultation — ${p.full_name}`;
  }

  const { data, error } = await supabase
    .from("sessions")
    .insert({ title, patient_id: parsedPatient.success ? parsedPatient.data : null })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not create session");

  revalidatePath("/", "layout");
  redirect(`/sessions/${data.id}`);
}

export async function updateSession(id: string, patch: z.input<typeof sessionUpdateSchema>): Promise<Result> {
  const { supabase } = await requireUser();
  const parsedId = uuid.safeParse(id);
  const parsed = sessionUpdateSchema.safeParse(patch);
  if (!parsedId.success || !parsed.success) return { ok: false, error: "Invalid input" };

  const { error } = await supabase.from("sessions").update(parsed.data).eq("id", id);
  if (error) return { ok: false, error: error.message };
  if (parsed.data.title !== undefined || parsed.data.patient_id !== undefined) revalidatePath("/", "layout");
  return { ok: true };
}

export async function recordConsent(id: string, method: "verbal" | "written"): Promise<Result<string>> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success || !["verbal", "written"].includes(method)) return { ok: false, error: "Invalid input" };
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("sessions")
    .update({ consent_obtained_at: now, consent_method: method })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: now };
}

export async function deleteSession(id: string) {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) throw new Error("Invalid id");
  const { data: recs } = await supabase.from("recordings").select("storage_path").eq("session_id", id);
  await deleteRecordingObjects(supabase, (recs ?? []).map((r) => r.storage_path));
  await supabase.from("sessions").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/sessions");
}

/** Called after the browser uploaded audio straight to the private bucket. */
export async function registerRecording(input: z.input<typeof registerRecordingSchema>): Promise<Result<Recording>> {
  const { supabase, user } = await requireUser();
  const parsed = registerRecordingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid recording" };
  const { sessionId, storagePath, mimeType, durationSeconds, sizeBytes } = parsed.data;
  if (!isOwnedRecordingPath(storagePath, user.id, sessionId)) return { ok: false, error: "Invalid storage path" };

  const { data, error } = await supabase
    .from("recordings")
    .insert({
      session_id: sessionId,
      storage_path: storagePath,
      mime_type: mimeType,
      duration_seconds: durationSeconds,
      size_bytes: sizeBytes,
    })
    .select("*")
    .single<Recording>();
  if (error || !data) return { ok: false, error: error?.message ?? "Could not save recording" };

  const { data: s } = await supabase.from("sessions").select("duration_seconds, status").eq("id", sessionId).single();
  await supabase
    .from("sessions")
    .update({
      duration_seconds: (s?.duration_seconds ?? 0) + durationSeconds,
      status: s?.status === "draft" ? "recorded" : s?.status,
    })
    .eq("id", sessionId);

  return { ok: true, data };
}

export async function getRecordingUrl(recordingId: string): Promise<Result<string>> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(recordingId).success) return { ok: false, error: "Invalid id" };
  const { data } = await supabase.from("recordings").select("storage_path").eq("id", recordingId).maybeSingle();
  if (!data) return { ok: false, error: "Not found" };
  try {
    return { ok: true, data: await createPlaybackUrl(supabase, data.storage_path) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteRecording(recordingId: string): Promise<Result> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(recordingId).success) return { ok: false, error: "Invalid id" };
  const { data } = await supabase.from("recordings").select("storage_path").eq("id", recordingId).maybeSingle();
  if (!data) return { ok: false, error: "Not found" };
  await deleteRecordingObjects(supabase, [data.storage_path]);
  const { error } = await supabase.from("recordings").delete().eq("id", recordingId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

const labelsSchema = z.record(z.string().regex(/^\d+$/), z.string().trim().min(1).max(40));

export async function updateSpeakerLabels(transcriptId: string, labels: Record<string, string>): Promise<Result> {
  const { supabase } = await requireUser();
  const parsed = labelsSchema.safeParse(labels);
  if (!uuid.safeParse(transcriptId).success || !parsed.success) return { ok: false, error: "Invalid input" };
  const { error } = await supabase.from("transcripts").update({ speaker_labels: parsed.data }).eq("id", transcriptId);
  return error ? { ok: false, error: error.message } : { ok: true };
}
