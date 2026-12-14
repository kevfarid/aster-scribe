import { NextResponse } from "next/server";
import { getUserForApi } from "@/server/auth";
import { CORTI_CONFIGURED, createInteraction } from "@/server/services/corti";

/** Creates the Corti interaction the ambient recording will stream into. */
export async function POST() {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!CORTI_CONFIGURED) return NextResponse.json({ error: "Corti is not configured." }, { status: 503 });

  try {
    const { interactionId } = await createInteraction();
    return NextResponse.json({ interactionId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not create a Corti interaction";
    console.error("[corti/interactions]", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
