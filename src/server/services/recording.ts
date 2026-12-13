import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { RECORDINGS_BUCKET } from "@/lib/env";

/**
 * Recording service: audio objects live in a private bucket under
 * <user_id>/<session_id>/<file>. All calls use the clinician's own client, so
 * storage RLS rejects access to any other tenant's audio.
 */
export function recordingPathPrefix(userId: string, sessionId: string) {
  return `${userId}/${sessionId}/`;
}

export function isOwnedRecordingPath(path: string, userId: string, sessionId: string) {
  return path.startsWith(recordingPathPrefix(userId, sessionId)) && !path.includes("..");
}

export async function downloadRecording(supabase: SupabaseClient, path: string) {
  const { data, error } = await supabase.storage.from(RECORDINGS_BUCKET).download(path);
  if (error || !data) throw new Error(`Could not read recording: ${error?.message ?? "not found"}`);
  return data.arrayBuffer();
}

export async function createPlaybackUrl(supabase: SupabaseClient, path: string, expiresIn = 60 * 10) {
  const { data, error } = await supabase.storage.from(RECORDINGS_BUCKET).createSignedUrl(path, expiresIn);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function deleteRecordingObjects(supabase: SupabaseClient, paths: string[]) {
  if (paths.length === 0) return;
  await supabase.storage.from(RECORDINGS_BUCKET).remove(paths);
}
