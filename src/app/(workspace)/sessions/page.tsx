import { Suspense } from "react";
import { SessionHistory } from "@/components/session/SessionHistory";
import { PageLoading } from "@/components/shell/ShellSkeleton";
import type { Session, SessionListItem } from "@/lib/types";
import { requireUser } from "@/server/auth";

export default function SessionsPage(props: PageProps<"/sessions">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Sessions {...props} />
    </Suspense>
  );
}

async function Sessions({ searchParams }: PageProps<"/sessions">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 200) : "";
  const { supabase } = await requireUser();

  let sessions: SessionListItem[] = [];
  if (query) {
    const { data: hits } = await supabase.rpc("search_sessions", { q: query }).select("id");
    const ids = ((hits ?? []) as Pick<Session, "id">[]).map((s) => s.id);
    if (ids.length) {
      const { data } = await supabase
        .from("sessions")
        .select("id, title, status, created_at, duration_seconds, patient:patients(id, full_name)")
        .in("id", ids)
        .order("created_at", { ascending: false })
        .returns<SessionListItem[]>();
      sessions = data ?? [];
    }
  } else {
    const { data } = await supabase
      .from("sessions")
      .select("id, title, status, created_at, duration_seconds, patient:patients(id, full_name)")
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<SessionListItem[]>();
    sessions = data ?? [];
  }

  return <SessionHistory sessions={sessions} query={query} />;
}
