import { NextResponse } from "next/server";
import { uuid } from "@/lib/schemas";
import { getUserForApi } from "@/server/auth";
import { CORTI_CONFIGURED, generateDocument } from "@/server/services/corti";

export const maxDuration = 300;

/** Generates the clinical note for a finished interaction, from the configured template. */
export async function POST(req: Request) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!CORTI_CONFIGURED) return NextResponse.json({ error: "Corti is not configured." }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as { interactionId?: string; templateId?: string };
  if (!uuid.safeParse(body.interactionId).success) {
    return NextResponse.json({ error: "Invalid interactionId" }, { status: 400 });
  }
  if (!uuid.safeParse(body.templateId).success) {
    return NextResponse.json({ error: "Pick a template first" }, { status: 400 });
  }

  try {
    const note = await generateDocument(body.interactionId!, body.templateId!);
    return NextResponse.json(note);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate the note";
    console.error("[corti/documents]", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
