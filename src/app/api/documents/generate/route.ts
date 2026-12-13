import { after, NextResponse } from "next/server";
import { createTextStreamResponse, streamText, toTextStream } from "ai";
import { markdownToHtml } from "@/lib/markdown";
import { generateRequestSchema } from "@/lib/schemas";
import type { Template } from "@/lib/types";
import { getUserForApi } from "@/server/auth";
import {
  buildSourceMaterial,
  generationInstructions,
  generationPrompt,
  getDocumentModel,
  hasSourceMaterial,
  isMockAI,
  mockDocumentMarkdown,
  simulatedTextStream,
} from "@/server/services/generation";
import { loadSessionSource } from "@/server/services/sessions";

export const maxDuration = 120;

export async function POST(req: Request) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase } = auth;

  const parsed = generateRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { sessionId, templateId, settings, title } = parsed.data;

  const source = await loadSessionSource(supabase, sessionId);
  if (!source) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (!hasSourceMaterial(source.session, source.transcripts)) {
    return NextResponse.json(
      { error: "Add a transcript, context or observations before generating a document." },
      { status: 422 },
    );
  }

  const { data: template } = await supabase.from("templates").select("*").eq("id", templateId).maybeSingle<Template>();
  if (!template) return NextResponse.json({ error: "Template not found" }, { status: 404 });

  const mock = isMockAI();
  let model;
  if (!mock) {
    try {
      model = getDocumentModel();
    } catch (err) {
      return NextResponse.json({ error: (err as Error).message }, { status: 500 });
    }
  }

  const { data: doc, error } = await supabase
    .from("documents")
    .insert({ session_id: sessionId, template_id: templateId, title: title ?? template.name, settings })
    .select("id")
    .single();
  if (error || !doc) return NextResponse.json({ error: error?.message ?? "Could not create document" }, { status: 500 });

  if (mock || !model) {
    const markdown = mockDocumentMarkdown({ template, settings, session: source.session, transcripts: source.transcripts });
    const html = markdownToHtml(markdown);
    await supabase.from("documents").update({ content_html: html }).eq("id", doc.id);
    await supabase.from("document_versions").insert({ document_id: doc.id, content_html: html, source: "generated" });
    await supabase.from("sessions").update({ status: "documented" }).eq("id", sessionId);
    return new Response(simulatedTextStream(markdown), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Document-Id": doc.id, "X-Simulated": "1" },
    });
  }

  const result = streamText({
    model,
    instructions: generationInstructions(settings),
    prompt: generationPrompt({
      templateName: template.name,
      templateInstructions: template.instructions,
      extraInstructions: settings.instructions,
      source: buildSourceMaterial(source),
    }),
    temperature: 0.2,
  });

  // Persist server-side once the stream completes, even if the tab is closed.
  after(async () => {
    try {
      const html = markdownToHtml(await result.text);
      await supabase.from("documents").update({ content_html: html }).eq("id", doc.id);
      await supabase.from("document_versions").insert({ document_id: doc.id, content_html: html, source: "generated" });
      await supabase.from("sessions").update({ status: "documented" }).eq("id", sessionId);
    } catch (err) {
      console.error("[generate] persist failed", err);
    }
  });

  return createTextStreamResponse({
    stream: toTextStream({ stream: result.stream }),
    headers: { "X-Document-Id": doc.id },
  });
}
