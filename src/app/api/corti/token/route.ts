import { NextResponse } from "next/server";
import { getUserForApi } from "@/server/auth";
import { CORTI_CONFIGURED, getAccessToken } from "@/server/services/corti";

/**
 * Hands the browser a short-lived, stream-scoped Corti access token. The client
 * secret stays on the server; the web component calls this through
 * `authConfig.refreshAccessToken`.
 */
export async function POST() {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!CORTI_CONFIGURED) return NextResponse.json({ error: "Corti is not configured." }, { status: 503 });

  try {
    const { accessToken, expiresIn } = await getAccessToken("stream");
    return NextResponse.json({ accessToken, expiresIn });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not obtain a Corti token";
    console.error("[corti/token]", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
