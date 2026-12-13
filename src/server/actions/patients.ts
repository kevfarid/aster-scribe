"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { patientInputSchema, uuid } from "@/lib/schemas";
import { requireUser } from "@/server/auth";

type Result = { ok: true } | { ok: false; error: string };

export async function savePatient(id: string | null, input: z.input<typeof patientInputSchema>): Promise<Result> {
  const { supabase } = await requireUser();
  const parsed = patientInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const query = id
    ? uuid.safeParse(id).success
      ? supabase.from("patients").update(parsed.data).eq("id", id)
      : null
    : supabase.from("patients").insert(parsed.data);
  if (!query) return { ok: false, error: "Invalid id" };

  const { error } = await query;
  if (error) return { ok: false, error: error.message };
  revalidatePath("/patients");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deletePatient(id: string): Promise<Result> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid id" };
  const { error } = await supabase.from("patients").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/patients");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Fictional patients for development and demos. Never real people. */
const SYNTHETIC_PATIENTS = [
  { full_name: "Alex Rivera (synthetic)", date_of_birth: "1978-04-12", sex: "male", external_id: "DEMO-0001", notes: "Hypertension on lisinopril. Ex-smoker." },
  { full_name: "María González (sintético)", date_of_birth: "1991-09-03", sex: "female", external_id: "DEMO-0002", notes: "Habla español. Cefaleas recurrentes." },
  { full_name: "Sam Taylor (synthetic)", date_of_birth: "2003-01-27", sex: "other", external_id: "DEMO-0003", notes: "Asthma, uses salbutamol inhaler as needed." },
  { full_name: "Priya Shah (synthetic)", date_of_birth: "1965-11-30", sex: "female", external_id: "DEMO-0004", notes: "Type 2 diabetes. Annual review due." },
] as const;

export async function createSyntheticPatients(): Promise<Result> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("patients")
    .insert(SYNTHETIC_PATIENTS.map((p) => ({ ...p, is_synthetic: true })));
  if (error) return { ok: false, error: error.message };
  revalidatePath("/patients");
  revalidatePath("/", "layout");
  return { ok: true };
}
