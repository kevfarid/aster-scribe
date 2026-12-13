import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { ShellSkeleton } from "@/components/shell/ShellSkeleton";
import type { SessionListItem } from "@/lib/types";
import { requireUser } from "@/server/auth";

async function WorkspaceFrame({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("sessions")
    .select("id, title, status, created_at, duration_seconds, patient:patients(id, full_name)")
    .order("created_at", { ascending: false })
    .limit(40)
    .returns<SessionListItem[]>();

  return (
    <AppShell userEmail={user.email ?? ""} sessions={data ?? []}>
      {children}
    </AppShell>
  );
}

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <WorkspaceFrame>{children}</WorkspaceFrame>
    </Suspense>
  );
}
