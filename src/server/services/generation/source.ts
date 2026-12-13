import "server-only";

import type { Patient, Session, Transcript } from "@/lib/types";

function ageFrom(dob: string | null) {
  if (!dob) return null;
  const d = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

function ts(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function speakerName(labels: Record<string, string>, speaker: number) {
  return labels[String(speaker)] ?? `Speaker ${speaker + 1}`;
}

export function formatTranscript(transcripts: Transcript[]) {
  return transcripts
    .map((t, i) => {
      const lines = t.segments.map(
        (s) => `[${ts(s.start)}] ${speakerName(t.speaker_labels, s.speaker)}: ${s.text}`,
      );
      return transcripts.length > 1 ? `--- Recording ${i + 1} ---\n${lines.join("\n")}` : lines.join("\n");
    })
    .join("\n\n");
}

/**
 * Builds the source material block sent to the model. Patient identifiers
 * (name, record number, date of birth) are deliberately left out: only age and
 * sex are shared, which is the minimum needed for clinical phrasing.
 */
export function buildSourceMaterial(opts: {
  session: Session;
  patient: Patient | null;
  transcripts: Transcript[];
}) {
  const { session, patient, transcripts } = opts;
  const age = ageFrom(patient?.date_of_birth ?? null);
  const demographics = [
    age !== null ? `${age} years old` : null,
    patient?.sex && patient.sex !== "unknown" ? patient.sex : null,
  ]
    .filter(Boolean)
    .join(", ");

  const transcriptText = formatTranscript(transcripts);

  return [
    `<patient_demographics>${demographics || "Not provided"}</patient_demographics>`,
    `<consultation_date>${new Date(session.created_at).toISOString().slice(0, 10)}</consultation_date>`,
    `<consultation_transcript>\n${transcriptText || "No transcript recorded."}\n</consultation_transcript>`,
    `<clinician_context description="Background supplied by the clinician (referral, history, prior results). Treat as clinician-provided.">\n${session.context.trim() || "None"}\n</clinician_context>`,
    `<clinician_observations description="Findings the clinician personally observed or measured. These are professional observations.">\n${session.observations.trim() || "None"}\n</clinician_observations>`,
  ].join("\n\n");
}

export function hasSourceMaterial(session: Session, transcripts: Transcript[]) {
  return (
    transcripts.some((t) => t.segments.length > 0) ||
    session.context.trim().length > 0 ||
    session.observations.trim().length > 0
  );
}
