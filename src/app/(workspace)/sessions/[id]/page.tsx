import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SessionSkeleton } from "@/components/session/SessionSkeleton";
import { SessionWorkspace } from "@/components/session/SessionWorkspace";
import { uuid } from "@/lib/schemas";
import type { ClinicalDocument, Patient, Recording, Session, Template, Transcript } from "@/lib/types";
import { requireUser } from "@/server/auth";

export default function SessionPage(props: PageProps<"/sessions/[id]">) {
  return (
    <Suspense fallback={<SessionSkeleton />}>
      <SessionDetail {...props} />
    </Suspense>
  );
}

async function SessionDetail({ params }: PageProps<"/sessions/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, user } = await requireUser();

  const { data: session } = await supabase.from("sessions").select("*").eq("id", id).maybeSingle<Session>();
  if (!session) notFound();

  const [patients, recordings, transcripts, documents, templates] = await Promise.all([
    supabase.from("patients").select("*").order("full_name").returns<Patient[]>(),
    supabase.from("recordings").select("*").eq("session_id", id).order("created_at").returns<Recording[]>(),
    supabase.from("transcripts").select("*").eq("session_id", id).order("created_at").returns<Transcript[]>(),
    supabase.from("documents").select("*").eq("session_id", id).order("created_at").returns<ClinicalDocument[]>(),
    supabase.from("templates").select("*").order("created_at").returns<Template[]>(),
  ]);

  return (
    <SessionWorkspace
      key={session.id}
      userId={user.id}
      initialSession={session}
      patients={patients.data ?? []}
      initialRecordings={recordings.data ?? []}
      initialTranscripts={transcripts.data ?? []}
      initialDocuments={documents.data ?? []}
      templates={templates.data ?? []}
    />
  );
}
