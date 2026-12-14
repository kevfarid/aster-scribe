import { Suspense } from "react";
import { PageLoading } from "@/components/shell/ShellSkeleton";
import { TemplatesView } from "@/components/templates/TemplatesView";
import type { Template } from "@/lib/types";
import { requireUser } from "@/server/auth";

export default function TemplatesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Templates />
    </Suspense>
  );
}

async function Templates() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("templates").select("*").order("created_at").returns<Template[]>();
  return <TemplatesView templates={data ?? []} />;
}
