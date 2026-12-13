"use server";

import { z } from "zod";
import { uuid } from "@/lib/schemas";
import type { DocumentVersion } from "@/lib/types";
import { requireUser } from "@/server/auth";

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

const html = z.string().max(500_000);
const AUTOSAVE_SNAPSHOT_MS = 10 * 60 * 1000;

async function latestVersion(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], documentId: string) {
  const { data } = await supabase
    .from("document_versions")
    .select("content_html, created_at")
    .eq("document_id", documentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

/** Autosave. Also snapshots a version when the last one is older than 10 minutes. */
export async function saveDocumentContent(id: string, content: string): Promise<Result<string>> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success || !html.safeParse(content).success) return { ok: false, error: "Invalid input" };

  const { data, error } = await supabase
    .from("documents")
    .update({ content_html: content })
    .eq("id", id)
    .eq("status", "draft")
    .select("updated_at")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Document is finalized or no longer exists" };

  const last = await latestVersion(supabase, id);
  if (!last || (last.content_html !== content && Date.now() - new Date(last.created_at).getTime() > AUTOSAVE_SNAPSHOT_MS)) {
    await supabase.from("document_versions").insert({ document_id: id, content_html: content, source: "autosave" });
  }
  return { ok: true, data: data.updated_at };
}

export async function snapshotVersion(
  id: string,
  content: string,
  source: "manual" | "ai_edit",
  note?: string,
): Promise<Result> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success || !html.safeParse(content).success) return { ok: false, error: "Invalid input" };
  const last = await latestVersion(supabase, id);
  if (last?.content_html === content) return { ok: true };
  const { error } = await supabase
    .from("document_versions")
    .insert({ document_id: id, content_html: content, source, note: note?.slice(0, 200) ?? null });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function listVersions(id: string): Promise<Result<DocumentVersion[]>> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid id" };
  const { data, error } = await supabase
    .from("document_versions")
    .select("*")
    .eq("document_id", id)
    .order("created_at", { ascending: false })
    .limit(100);
  return error ? { ok: false, error: error.message } : { ok: true, data: (data ?? []) as DocumentVersion[] };
}

export async function restoreVersion(documentId: string, versionId: string): Promise<Result<string>> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(documentId).success || !uuid.safeParse(versionId).success) return { ok: false, error: "Invalid id" };
  const { data: v } = await supabase
    .from("document_versions")
    .select("content_html")
    .eq("id", versionId)
    .eq("document_id", documentId)
    .maybeSingle();
  if (!v) return { ok: false, error: "Version not found" };
  const { error } = await supabase
    .from("documents")
    .update({ content_html: v.content_html })
    .eq("id", documentId)
    .eq("status", "draft");
  if (error) return { ok: false, error: error.message };
  await supabase
    .from("document_versions")
    .insert({ document_id: documentId, content_html: v.content_html, source: "restored" });
  return { ok: true, data: v.content_html };
}

export async function renameDocument(id: string, title: string): Promise<Result> {
  const { supabase } = await requireUser();
  const t = z.string().trim().min(1).max(200).safeParse(title);
  if (!uuid.safeParse(id).success || !t.success) return { ok: false, error: "Invalid title" };
  const { error } = await supabase.from("documents").update({ title: t.data }).eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Clinician sign-off: requires explicit review attestation from the client. */
export async function finalizeDocument(id: string, content: string, attested: boolean): Promise<Result<string>> {
  const { supabase } = await requireUser();
  if (!attested) return { ok: false, error: "Review must be confirmed before finalizing." };
  if (!uuid.safeParse(id).success || !html.safeParse(content).success) return { ok: false, error: "Invalid input" };
  const finalizedAt = new Date().toISOString();
  const { error } = await supabase
    .from("documents")
    .update({ content_html: content, status: "final", finalized_at: finalizedAt })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  await supabase
    .from("document_versions")
    .insert({ document_id: id, content_html: content, source: "finalized", note: "Reviewed and finalized by clinician" });
  return { ok: true, data: finalizedAt };
}

export async function reopenDocument(id: string): Promise<Result> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid id" };
  const { error } = await supabase.from("documents").update({ status: "draft", finalized_at: null }).eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deleteDocument(id: string): Promise<Result> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid id" };
  const { error } = await supabase.from("documents").delete().eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}
