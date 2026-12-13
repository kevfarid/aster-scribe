import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { MOCK_MODE, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { createMockClient } from "@/server/mock/client";

/**
 * Request-scoped Supabase client acting as the signed-in clinician.
 * Uses the anon/publishable key only, so Row Level Security always applies.
 */
export async function createClient() {
  const cookieStore = await cookies();
  if (MOCK_MODE) return createMockClient(cookieStore);
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}
