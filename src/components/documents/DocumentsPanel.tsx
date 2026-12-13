"use client";

import { Box, Button, EmptyState, Flex, HStack, Spinner, Stack, Tabs, Text, VStack } from "@chakra-ui/react";
import { FileText, Lock, Sparkles } from "lucide-react";
import { TextSkeleton } from "@/components/common/Pending";
import type { Template } from "@/lib/types";
import { DocumentEditor } from "./DocumentEditor";
import type { DocumentsState } from "./useDocuments";

/** Centre canvas for the Note tab: document switcher and the active editor. */
export function DocumentsPanel({
  docs,
  templates,
  hasSource,
  defaultLanguage,
  onCreate,
}: {
  docs: DocumentsState;
  templates: Template[];
  hasSource: boolean;
  defaultLanguage: "en" | "es";
  onCreate: () => void;
}) {
  const { documents, active, activeId, streaming, generating } = docs;
  const systemTemplates = templates.filter((t) => !t.user_id);

  return (
    <Flex direction="column" h="full" minH="0">
      {documents.length > 1 && (
        <HStack px={{ base: "4", md: "6" }} pt="2" borderBottomWidth="1px" borderColor="border.muted" flexShrink={0}>
          <Box overflowX="auto" minW="0" flex="1">
            <Tabs.Root value={activeId ?? undefined} onValueChange={(e) => docs.setActiveId(e.value)} variant="line" size="sm">
              <Tabs.List borderBottomWidth="0">
                {documents.map((d) => (
                  <Tabs.Trigger key={d.id} value={d.id} disabled={!!streaming && streaming.id !== d.id} maxW="56">
                    {d.status === "final" ? <Lock size={13} /> : <FileText size={13} />}
                    <Text truncate>{d.title}</Text>
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
            </Tabs.Root>
          </Box>
        </HStack>
      )}

      <Box flex="1" minH="0">
        {generating && generating.phase === "preparing" ? (
          <GeneratingState title={generating.title} />
        ) : active ? (
          <DocumentEditor
            key={active.id}
            document={active}
            streamingHtml={streaming?.id === active.id ? streaming.html : undefined}
            onDocumentChange={(change) => docs.patch(active.id, change)}
            onDeleted={() => docs.remove(active.id)}
          />
        ) : (
          <EmptyState.Root py={{ base: "12", md: "20" }}>
            <EmptyState.Content maxW="md" mx="auto">
              <EmptyState.Indicator color="brand.fg">
                <Sparkles />
              </EmptyState.Indicator>
              <VStack textAlign="center" gap="1.5">
                <EmptyState.Title>Create a note</EmptyState.Title>
                <EmptyState.Description>
                  {hasSource
                    ? "Choose a template. The draft uses only what was said in the consultation and the context you added."
                    : "Transcribe the consultation, or add context, then draft a note from a template."}
                </EmptyState.Description>
              </VStack>
              <Stack gap="2" w="full" mt="4">
                {systemTemplates.map((t) => (
                  <Button
                    key={t.id}
                    variant="outline"
                    justifyContent="space-between"
                    disabled={!hasSource || !!generating}
                    loading={generating?.templateId === t.id}
                    loadingText={t.name}
                    onClick={() =>
                      docs.generate({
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
                <Button variant="ghost" size="sm" onClick={onCreate} disabled={!hasSource || !!generating}>
                  More options and custom templates
                </Button>
              </Stack>
            </EmptyState.Content>
          </EmptyState.Root>
        )}
      </Box>
    </Flex>
  );
}

/** Shown from the click until the first words stream in. */
function GeneratingState({ title }: { title: string }) {
  return (
    <Stack gap="6" maxW="3xl" mx="auto" px={{ base: "4", md: "10" }} py={{ base: "6", md: "10" }} aria-live="polite" aria-busy>
      <HStack gap="3">
        <Spinner size="sm" color="brand.fg" />
        <Stack gap="0">
          <Text fontWeight="semibold">Creating {title}</Text>
          <Text textStyle="sm" color="fg.muted">
            Reading the transcript and your context, then drafting. This usually takes a few seconds.
          </Text>
        </Stack>
      </HStack>
      <Stack gap="8">
        <Stack gap="3">
          <Box h="4" w="32" bg="bg.emphasized" rounded="sm" />
          <TextSkeleton lines={4} />
        </Stack>
        <Stack gap="3">
          <Box h="4" w="24" bg="bg.emphasized" rounded="sm" />
          <TextSkeleton lines={3} />
        </Stack>
      </Stack>
    </Stack>
  );
}
