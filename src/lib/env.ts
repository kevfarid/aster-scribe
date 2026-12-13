export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export const RECORDINGS_BUCKET = "recordings";

/**
 * Demo mode: runs the whole app without Supabase, using a local file-backed
 * store. Enabled explicitly with NEXT_PUBLIC_MOCK_MODE=true, or automatically
 * in development when Supabase is not configured (missing or placeholder values). Never implicit in production.
 */
const SUPABASE_CONFIGURED =
  !!SUPABASE_URL && !!SUPABASE_ANON_KEY && !SUPABASE_URL.includes("your-project") && !SUPABASE_ANON_KEY.startsWith("your-");

export const MOCK_MODE =
  process.env.NEXT_PUBLIC_MOCK_MODE === "true" ||
  (!SUPABASE_CONFIGURED && process.env.NODE_ENV !== "production");

export const MOCK_AUTH_COOKIE = "aster-demo-user";
export const DEMO_EMAIL = "demo@aster.local";
