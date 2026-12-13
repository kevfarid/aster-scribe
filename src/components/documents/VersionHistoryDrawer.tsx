"use client";

import { Badge, Box, Button, CloseButton, Drawer, HStack, Portal, Spinner, Stack, Text } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { toaster } from "@/components/ui/toaster";
import { formatDateTime } from "@/lib/format";
import type { DocumentVersion } from "@/lib/types";
import { listVersions, restoreVersion } from "@/server/actions/documents";
import { editorContentStyles } from "./editorStyles";

const SOURCE = {
  generated: { label: "AI draft", palette: "brand" },
  ai_edit: { label: "AI edit", palette: "purple" },
  manual: { label: "Saved", palette: "gray" },
  autosave: { label: "Autosave", palette: "gray" },
  finalized: { label: "Finalized", palette: "green" },
  restored: { label: "Restored", palette: "blue" },
} as const;

export function VersionHistoryDrawer({
  documentId,
  open,
  onOpenChange,
  canRestore,
  onRestored,
}: {
  documentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canRestore: boolean;
  onRestored: (html: string) => void;
}) {
  const [versions, setVersions] = useState<DocumentVersion[] | null>(null);
  const [selected, setSelected] = useState<DocumentVersion | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    listVersions(documentId).then((res) => {
      if (cancelled) return;
      if (!res.ok) return toaster.error({ title: "Could not load history", description: res.error });
      setVersions(res.data ?? []);
      setSelected(res.data?.[0] ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [open, documentId]);

  return (
    <Drawer.Root open={open} onOpenChange={(e) => onOpenChange(e.open)} size="lg">
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content>
            <Drawer.Header>
              <Drawer.Title>Version history</Drawer.Title>
            </Drawer.Header>
            <Drawer.Body>
              {!versions ? (
                <Spinner />
              ) : versions.length === 0 ? (
                <Text color="fg.muted" textStyle="sm">
                  No versions saved yet.
                </Text>
              ) : (
                <Stack gap="4">
                  <Stack gap="1" maxH="44" overflowY="auto">
                    {versions.map((v) => (
                      <HStack
                        key={v.id}
                        as="button"
                        onClick={() => setSelected(v)}
                        justify="space-between"
                        px="3"
                        py="2"
                        rounded="md"
                        textAlign="left"
                        bg={selected?.id === v.id ? "bg.muted" : undefined}
                        _hover={{ bg: "bg.subtle" }}
                      >
                        <Text textStyle="sm">{formatDateTime(v.created_at)}</Text>
                        <HStack gap="2">
                          {v.note && (
                            <Text textStyle="xs" color="fg.muted" truncate maxW="48">
                              {v.note}
                            </Text>
                          )}
                          <Badge size="xs" variant="subtle" colorPalette={SOURCE[v.source].palette}>
                            {SOURCE[v.source].label}
                          </Badge>
                        </HStack>
                      </HStack>
                    ))}
                  </Stack>
                  {selected && (
                    <Box
                      borderWidth="1px"
                      borderColor="border.muted"
                      rounded="lg"
                      p="5"
                      css={editorContentStyles}
                      dangerouslySetInnerHTML={{ __html: selected.content_html }}
                    />
                  )}
                </Stack>
              )}
            </Drawer.Body>
            <Drawer.Footer>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                size="sm"
                disabled={!selected || !canRestore}
                loading={restoring}
                title={canRestore ? undefined : "Reopen the document to restore a version"}
                onClick={async () => {
                  if (!selected) return;
                  setRestoring(true);
                  const res = await restoreVersion(documentId, selected.id);
                  setRestoring(false);
                  if (!res.ok) return toaster.error({ title: "Could not restore", description: res.error });
                  onRestored(res.data ?? selected.content_html);
                  onOpenChange(false);
                  toaster.success({ title: "Version restored" });
                }}
              >
                Restore this version
              </Button>
            </Drawer.Footer>
            <Drawer.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
