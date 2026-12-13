import { PatientsView } from "@/components/patients/PatientsView";
import type { Patient } from "@/lib/types";
import { requireUser } from "@/server/auth";

export default async function PatientsPage() {
  const { supabase } = await requireUser();
  const [{ data: patients }, { data: counts }] = await Promise.all([
    supabase.from("patients").select("*").order("full_name").returns<Patient[]>(),
    supabase.from("sessions").select("patient_id").not("patient_id", "is", null),
  ]);
  const sessionCounts: Record<string, number> = {};
  for (const row of counts ?? []) sessionCounts[row.patient_id] = (sessionCounts[row.patient_id] ?? 0) + 1;
  return <PatientsView patients={patients ?? []} sessionCounts={sessionCounts} />;
}
