"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { templateInputSchema, uuid } from "@/lib/schemas";
import { requireUser } from "@/server/auth";

type Result = { ok: true } | { ok: false; error: string };

export async function saveTemplate(id: string | null, input: z.input<typeof templateInputSchema>): Promise<Result> {
  const { supabase } = await requireUser();
  const parsed = templateInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  if (id && !uuid.safeParse(id).success) return { ok: false, error: "Invalid id" };

  // System templates (user_id null) are excluded by RLS on update; edits create copies instead.
  const { error } = id
    ? await supabase.from("templates").update(parsed.data).eq("id", id)
    : await supabase.from("templates").insert({ ...parsed.data, category: "custom" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/templates");
  return { ok: true };
}

export async function deleteTemplate(id: string): Promise<Result> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid id" };
  const { error } = await supabase.from("templates").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/templates");
  return { ok: true };
}
