export type SessionLanguage = "en" | "es" | "multi";
export type SessionStatus = "draft" | "recorded" | "transcribed" | "documented";

export interface Patient {
  id: string;
  full_name: string;
  date_of_birth: string | null;
  sex: "female" | "male" | "other" | "unknown" | null;
  external_id: string | null;
  notes: string;
  is_synthetic: boolean;
  created_at: string;
}

export interface Template {
  id: string;
  user_id: string | null;
  name: string;
  description: string;
  category: "soap" | "consultation" | "follow_up" | "letter" | "custom";
  instructions: string;
  created_at: string;
}

export interface Session {
  id: string;
  patient_id: string | null;
  title: string;
  language: SessionLanguage;
  status: SessionStatus;
  consent_obtained_at: string | null;
  consent_method: "verbal" | "written" | null;
  context: string;
  observations: string;
  duration_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface SessionListItem extends Pick<Session, "id" | "title" | "status" | "created_at" | "duration_seconds"> {
  patient: Pick<Patient, "id" | "full_name"> | null;
}

export interface Recording {
  id: string;
  session_id: string;
  storage_path: string;
  mime_type: string;
  duration_seconds: number | null;
  size_bytes: number | null;
  status: "uploaded" | "transcribing" | "transcribed" | "failed";
  error: string | null;
  created_at: string;
}

export interface TranscriptSegment {
  speaker: number;
  start: number;
  end: number;
  text: string;
}

export interface Transcript {
  id: string;
  session_id: string;
  recording_id: string | null;
  provider: string;
  language: string | null;
  segments: TranscriptSegment[];
  speaker_labels: Record<string, string>;
  full_text: string;
  created_at: string;
}

export type DetailLevel = "concise" | "standard" | "detailed";
export type WritingStyle = "bullets" | "narrative" | "mixed";
export type OutputLanguage = "en" | "es";

export interface DocumentSettings {
  detailLevel: DetailLevel;
  style: WritingStyle;
  language: OutputLanguage;
  instructions?: string;
}

export interface ClinicalDocument {
  id: string;
  session_id: string;
  template_id: string | null;
  title: string;
  content_html: string;
  settings: Partial<DocumentSettings>;
  status: "draft" | "final";
  finalized_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentVersion {
  id: string;
  document_id: string;
  content_html: string;
  source: "generated" | "ai_edit" | "manual" | "autosave" | "finalized" | "restored";
  note: string | null;
  created_at: string;
}
