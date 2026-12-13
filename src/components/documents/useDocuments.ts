"use client";

import { useRef, useState } from "react";
import { toaster } from "@/components/ui/toaster";
import { markdownToHtml } from "@/lib/markdown";
import { streamRequest } from "@/lib/stream";
import type { ClinicalDocument, Session } from "@/lib/types";
import type { NewDocumentRequest } from "./NewDocumentDialog";

/** Documents of one session: list, selection and streamed generation. */
export function useDocuments(session: Session, initialDocuments: ClinicalDocument[], onGenerated: () => void) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [activeId, setActiveId] = useState<string | null>(initialDocuments.at(-1)?.id ?? null);
  const [streaming, setStreaming] = useState<{ id: string; html: string } | null>(null);
  /** Set from the click until the stream ends, so feedback shows before the first token. */
  const [generating, setGenerating] = useState<{ templateId: string; title: string; phase: "preparing" | "drafting" } | null>(null);
  const generatingRef = useRef(false);

  const active = documents.find((d) => d.id === activeId) ?? null;

  const patch = (id: string, change: Partial<ClinicalDocument>) =>
    setDocuments((ds) => ds.map((d) => (d.id === id ? { ...d, ...change } : d)));

  const remove = (id: string) => {
    const rest = documents.filter((d) => d.id !== id);
    setDocuments(rest);
    setActiveId(rest.at(-1)?.id ?? null);
  };

  const generate = async (req: NewDocumentRequest) => {
    if (generatingRef.current) return;
    generatingRef.current = true;
    setGenerating({ templateId: req.templateId, title: req.title, phase: "preparing" });
    let docId: string | null = null;
    let html = "";
    try {
      await streamRequest(
        "/api/documents/generate",
        { sessionId: session.id, ...req },
        {
          onResponse: (res) => {
            docId = res.headers.get("X-Document-Id");
            if (!docId) throw new Error("Missing document id");
            const now = new Date().toISOString();
            const stub: ClinicalDocument = {
              id: docId,
              session_id: session.id,
              template_id: req.templateId,
              title: req.title,
              content_html: "",
              settings: req.settings,
              status: "draft",
              finalized_at: null,
              created_at: now,
              updated_at: now,
            };
            setDocuments((ds) => [...ds, stub]);
            setActiveId(docId);
            setStreaming({ id: docId, html: "" });
            setGenerating((g) => (g ? { ...g, phase: "drafting" } : g));
          },
          onText: (text) => {
            html = markdownToHtml(text);
            if (docId) setStreaming({ id: docId, html });
          },
        },
      );
      if (docId) {
        patch(docId, { content_html: html });
        onGenerated();
      }
    } catch (e) {
      toaster.error({ title: "Could not generate document", description: (e as Error).message });
      if (docId) patch(docId, { content_html: html });
    } finally {
      setStreaming(null);
      setGenerating(null);
      generatingRef.current = false;
    }
  };

  return { documents, active, activeId, setActiveId, streaming, generating, generate, patch, remove };
}

export type DocumentsState = ReturnType<typeof useDocuments>;
