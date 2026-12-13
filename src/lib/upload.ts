"use client";

import { MOCK_MODE, RECORDINGS_BUCKET } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

/** Upload audio to private storage as the signed-in clinician (local store in demo mode). */
export async function uploadRecording(path: string, blob: Blob, contentType: string) {
  if (MOCK_MODE) {
    const res = await fetch(`/api/mock/storage?path=${encodeURIComponent(path)}`, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: blob,
    });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Upload failed");
    return;
  }
  const { error } = await createClient().storage.from(RECORDINGS_BUCKET).upload(path, blob, { contentType, upsert: false });
  if (error) throw new Error(error.message);
}
