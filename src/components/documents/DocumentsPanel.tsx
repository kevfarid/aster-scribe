"use client";

import { Box, Button, EmptyState, Flex, HStack, Stack, Tabs, Text, VStack } from "@chakra-ui/react";
import { FilePlus2, FileText, Lock, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { toaster } from "@/components/ui/toaster";
import { markdownToHtml } from "@/lib/markdown";
import { streamRequest } from "@/lib/stream";
import type { ClinicalDocument, Session, Template, Transcript } from "@/lib/types";
import { DocumentEditor } from "./DocumentEditor";
import { NewDocumentDialog, type NewDocumentRequest } from "./NewDocumentDialog";

export function DocumentsPanel({
  session,
  transcripts,
  initialDocuments,
  templates,
  onDocumentGenerated,
}: {
  session: Session;
  transcripts: Transcript[];
  initialDocuments: ClinicalDocument[];
  templates: Template[];
  onDocumentGenerated: () => void;
}) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [activeId, setActiveId] = useState<string | null>(initialDocuments.at(-1)?.id ?? null);
  const [streaming, setStreaming] = useState<{ id: string; html: string } | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; templateId?: string }>({ open: false });
  const generatingRef = useRef(false);

  const hasSource =
    transcripts.some((t) => t.segments.length > 0) ||
    session.context.trim().length > 0 ||
    session.observations.trim().length > 0;

  const active = documents.find((d) => d.id === activeId) ?? null;
  const defaultLanguage = session.language === "es" ? "es" : "en";

  const patchDocument = (id: string, patch: Partial<ClinicalDocument>) =>
    setDocuments((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  const generate = async (req: NewDocumentRequest) => {
    if (generatingRef.current) return;
    generatingRef.current = true;
    setDialog({ open: false });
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
          },
          onText: (text) => {
            html = markdownToHtml(text);
            if (docId) setStreaming({ id: docId, html });
          },
        },
      );
      if (docId) {
        patchDocument(docId, { content_html: html });
        onDocumentGenerated();
      }
    } catch (e) {
      toaster.error({ title: "Could not generate document", description: (e as Error).message });
      if (docId) patchDocument(docId, { content_html: html });
    } finally {
      setStreaming(null);
      generatingRef.current = false;
    }
  };

  const systemTemplates = templates.filter((t) => !t.user_id);

  return (
    <Flex direction="column" h="full" minH="0">
      {/* Document tabs */}
      <HStack
        px={{ base: "4", md: "6" }}
        pt="3"
        gap="3"
        justify="space-between"
        borderBottomWidth="1px"
        borderColor="border.muted"
        bg="bg.canvas"
        flexShrink={0}
      >
        <Box overflowX="auto" minW="0" flex="1">
          {documents.length > 0 ? (
            <Tabs.Root value={activeId ?? undefined} onValueChange={(e) => setActiveId(e.value)} variant="line" size="sm">
              <Tabs.List borderBottomWidth="0">
                {documents.map((d) => (
                  <Tabs.Trigger key={d.id} value={d.id} disabled={!!streaming && streaming.id !== d.id} maxW="56">
                    {d.status === "final" ? <Lock size={13} /> : <FileText size={13} />}
                    <Text truncate>{d.title}</Text>
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
            </Tabs.Root>
          ) : (
            <Text textStyle="sm" fontWeight="medium" color="fg.muted" pb="3">
              Documents
            </Text>
          )}
        </Box>
        <Button
          size="xs"
          variant="outline"
          mb="2"
          onClick={() => setDialog({ open: true })}
          disabled={!!streaming || !hasSource}
          title={hasSource ? undefined : "Record or add context first"}
        >
          <FilePlus2 /> New document
        </Button>
      </HStack>

      <Box flex="1" minH="0">
        {active ? (
          <DocumentEditor
            key={active.id}
            document={active}
            streamingHtml={streaming?.id === active.id ? streaming.html : undefined}
            onDocumentChange={(patch) => patchDocument(active.id, patch)}
            onDeleted={() => {
              const rest = documents.filter((d) => d.id !== active.id);
              setDocuments(rest);
              setActiveId(rest.at(-1)?.id ?? null);
            }}
          />
        ) : (
          <EmptyState.Root py="16">
            <EmptyState.Content maxW="md" mx="auto">
              <EmptyState.Indicator color="brand.fg">
                <Sparkles />
              </EmptyState.Indicator>
              <VStack textAlign="center" gap="1.5">
                <EmptyState.Title>Draft clinical documents</EmptyState.Title>
                <EmptyState.Description>
                  {hasSource
                    ? "Choose a template. The draft uses only what was said in the consultation and the context you added."
                    : "Record the consultation, or add context and observations, then generate a note from a template."}
                </EmptyState.Description>
              </VStack>
              <Stack gap="2" w="full" mt="4">
                {systemTemplates.map((t) => (
                  <Button
                    key={t.id}
                    variant="outline"
                    justifyContent="space-between"
                    disabled={!hasSource || !!streaming}
                    onClick={() =>
                      generate({
                        templateId: t.id,
                        title: t.name,
                        settings: { detailLevel: "standard", style: "mixed", language: defaultLanguage },
                      })
                    }
                    bg="bg.panel"
                  >
                    <Text>{t.name}</Text>
                    <Text color="fg.subtle" textStyle="xs" fontWeight="normal">
                      Generate
                    </Text>
                  </Button>
                ))}
                <Button variant="ghost" size="sm" onClick={() => setDialog({ open: true })} disabled={!hasSource || !!streaming}>
                  More options and custom templates
                </Button>
              </Stack>
            </EmptyState.Content>
          </EmptyState.Root>
        )}
      </Box>

      <NewDocumentDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog({ open })}
        templates={templates}
        defaultLanguage={defaultLanguage}
        defaultTemplateId={dialog.templateId}
        onSubmit={generate}
      />
    </Flex>
  );
}
