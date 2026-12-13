import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Patient, Session, Transcript } from "@/lib/types";

/** Load everything the generation service needs, through the tenant-scoped client. */
export async function loadSessionSource(supabase: SupabaseClient, sessionId: string) {
  const { data: session } = await supabase.from("sessions").select("*").eq("id", sessionId).maybeSingle<Session>();
  if (!session) return null;

  const [{ data: patient }, { data: transcripts }] = await Promise.all([
    session.patient_id
      ? supabase.from("patients").select("*").eq("id", session.patient_id).maybeSingle<Patient>()
      : Promise.resolve({ data: null as Patient | null }),
    supabase
      .from("transcripts")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true })
      .returns<Transcript[]>(),
  ]);

  return { session, patient: patient ?? null, transcripts: transcripts ?? [] };
}
