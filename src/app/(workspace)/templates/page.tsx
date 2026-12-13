import { TemplatesView } from "@/components/templates/TemplatesView";
import type { Template } from "@/lib/types";
import { requireUser } from "@/server/auth";

export default async function TemplatesPage() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("templates").select("*").order("created_at").returns<Template[]>();
  return <TemplatesView templates={data ?? []} />;
}
