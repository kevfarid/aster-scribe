import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Resolve the signed-in clinician or redirect to login (pages / server actions). */
export async function requireUser() {
  // Supabase reads Date.now() to check session expiry, which cannot be
  // prerendered: io() keeps the auth check out of the static shell.
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}

/** Same check for route handlers: returns null instead of redirecting. */
export async function getUserForApi() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { supabase, user: data.user };
}
