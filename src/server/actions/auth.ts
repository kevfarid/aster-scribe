"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO_EMAIL, MOCK_MODE } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const credentials = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export type AuthState = { error?: string; message?: string } | undefined;

/**
 * One-step email access: signs in, or creates the account when the email is new.
 * Email confirmation is off in Supabase, so sign-up returns a session directly.
 */
export async function continueWithEmail(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createClient();

  const signIn = await supabase.auth.signInWithPassword(parsed.data);
  if (!signIn.error) redirect("/sessions");
  if (signIn.error.code !== "invalid_credentials") return { error: signIn.error.message };

  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error?.code === "user_already_exists") return { error: "Incorrect password for this email." };
  if (error) return { error: error.message };
  if (!data.session) return { message: "Check your email to confirm your account, then sign in." };
  redirect("/sessions");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** Demo mode only: sign in as the shared local demo clinician. */
export async function signInDemo() {
  if (!MOCK_MODE) throw new Error("Demo mode is disabled");
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: DEMO_EMAIL, password: "demo-mode" });
  redirect("/sessions");
}
