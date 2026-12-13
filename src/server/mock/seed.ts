import "server-only";

/** Mirrors the built-in templates seeded by the SQL migration. */
export const SYSTEM_TEMPLATES = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "SOAP note",
    description: "Subjective, Objective, Assessment and Plan.",
    category: "soap",
    instructions: `Sections, in this order:
## Subjective
Presenting complaint, history of presenting complaint, relevant past history, medications and allergies as reported by the patient.
## Objective
Vital signs, examination findings and test results stated by the clinician or included in the clinician observations. Never infer findings from symptoms.
## Assessment
The clinician's stated impression or differential, keeping their exact level of certainty. If the clinician did not state one, write "Not documented."
## Plan
Investigations, treatment, medications (exactly as stated), safety-netting advice, referrals and follow-up that were actually discussed.`,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "General consultation",
    description: "Narrative consultation note for a general visit.",
    category: "consultation",
    instructions: `Sections, in this order:
## Reason for visit
## History of presenting complaint
## Relevant history
Past medical history, medications, allergies, social and family history that were discussed.
## Examination
Only findings stated by the clinician.
## Impression
## Plan
## Patient education and safety-netting`,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Follow-up visit",
    description: "Progress since the last visit and next steps.",
    category: "follow_up",
    instructions: `Sections, in this order:
## Reason for follow-up
## Interval history
Changes since the last visit as reported by the patient: symptoms, adherence, side effects.
## Current medications
Exactly as stated; flag anything unclear.
## Examination and results
## Assessment of progress
## Plan and next review`,
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "Patient summary letter",
    description: "Plain-language summary for the patient.",
    category: "letter",
    instructions: `Write a short letter addressed to the patient in plain, warm language (reading age about 12).
Paragraphs: what we discussed, what we found (only what the clinician stated), what happens next, when to seek urgent help (only advice actually given).
Avoid jargon; do not add advice that was not discussed. Sign off as "Your care team".`,
  },
] as const;

export const SYNTHETIC_PATIENTS = [
  { full_name: "Alex Rivera (synthetic)", date_of_birth: "1978-04-12", sex: "male", external_id: "DEMO-0001", notes: "Hypertension on lisinopril. Ex-smoker." },
  { full_name: "María González (sintético)", date_of_birth: "1991-09-03", sex: "female", external_id: "DEMO-0002", notes: "Habla español. Cefaleas recurrentes." },
  { full_name: "Sam Taylor (synthetic)", date_of_birth: "2003-01-27", sex: "other", external_id: "DEMO-0003", notes: "Asthma, uses salbutamol inhaler as needed." },
  { full_name: "Priya Shah (synthetic)", date_of_birth: "1965-11-30", sex: "female", external_id: "DEMO-0004", notes: "Type 2 diabetes. Annual review due." },
] as const;
