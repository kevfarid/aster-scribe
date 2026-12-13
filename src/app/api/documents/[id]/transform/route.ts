import { NextResponse } from "next/server";
import { createTextStreamResponse, streamText, toTextStream } from "ai";
import { transformRequestSchema, uuid } from "@/lib/schemas";
import type { ClinicalDocument } from "@/lib/types";
import { getUserForApi } from "@/server/auth";
import {
  buildSourceMaterial,
  getDocumentModel,
  isMockAI,
  mockTransformMarkdown,
  simulatedTextStream,
  transformInstructions,
  transformPrompt,
} from "@/server/services/generation";
import { loadSessionSource } from "@/server/services/sessions";

export const maxDuration = 120;

export async function POST(req: Request, ctx: RouteContext<"/api/documents/[id]/transform">) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase } = auth;

  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const parsed = transformRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const body = parsed.data;
  if (body.action === "custom" && !body.instruction) {
    return NextResponse.json({ error: "Instruction is required" }, { status: 400 });
  }

  const { data: doc } = await supabase.from("documents").select("*").eq("id", id).maybeSingle<ClinicalDocument>();
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  if (doc.status === "final") {
    return NextResponse.json({ error: "Reopen the finalized document before editing it." }, { status: 409 });
  }

  const source = await loadSessionSource(supabase, doc.session_id);
  if (!source) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  if (isMockAI()) {
    return new Response(simulatedTextStream(mockTransformMarkdown(body)), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Simulated": "1" },
    });
  }

  let model;
  try {
    model = getDocumentModel();
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }

  const result = streamText({
    model,
    instructions: transformInstructions(doc.settings.language === "es" ? "Spanish" : doc.settings.language ? "English" : undefined),
    prompt: transformPrompt({
      action: body.action,
      instruction: body.instruction,
      selectionHtml: body.selectionHtml,
      documentHtml: body.documentHtml,
      source: buildSourceMaterial(source),
    }),
    temperature: 0.2,
  });

  return createTextStreamResponse({ stream: toTextStream({ stream: result.stream }) });
}
