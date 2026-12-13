import { notFound } from "next/navigation";
import { PatientDetail } from "@/components/patients/PatientDetail";
import { uuid } from "@/lib/schemas";
import type { Patient, SessionListItem } from "@/lib/types";
import { requireUser } from "@/server/auth";

export default async function PatientPage({ params }: PageProps<"/patients/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase } = await requireUser();
  const { data: patient } = await supabase.from("patients").select("*").eq("id", id).maybeSingle<Patient>();
  if (!patient) notFound();
  const { data: sessions } = await supabase
    .from("sessions")
    .select("id, title, status, created_at, duration_seconds, patient:patients(id, full_name)")
    .eq("patient_id", id)
    .order("created_at", { ascending: false })
    .returns<SessionListItem[]>();
  return <PatientDetail patient={patient} sessions={sessions ?? []} />;
}
