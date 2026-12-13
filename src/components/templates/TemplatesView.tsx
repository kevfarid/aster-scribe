"use client";

import {
  Badge,
  Box,
  Button,
  CloseButton,
  Container,
  Dialog,
  Field,
  HStack,
  IconButton,
  Input,
  Portal,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SHEET_ON_PHONES } from "@/components/common/dialogSheet";
import { PageHeader } from "@/components/common/PageHeader";
import { Surface } from "@/components/ui/surface";
import { Tooltip } from "@/components/ui/tooltip";
import { toaster } from "@/components/ui/toaster";
import type { Template } from "@/lib/types";
import { deleteTemplate, saveTemplate } from "@/server/actions/templates";

type Draft = { id: string | null; name: string; description: string; instructions: string };

const BLANK: Draft = {
  id: null,
  name: "",
  description: "",
  instructions: "Sections, in this order:\n## Reason for visit\n## History\n## Examination\n## Plan",
};

export function TemplatesView({ templates }: { templates: Template[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<Template | null>(null);
  const [busy, setBusy] = useState(false);

  const system = templates.filter((t) => !t.user_id);
  const custom = templates.filter((t) => t.user_id);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    const res = await saveTemplate(draft.id, draft);
    setBusy(false);
    if (!res.ok) return toaster.error({ title: "Could not save template", description: res.error });
    setDraft(null);
    router.refresh();
  };

  const card = (t: Template) => (
    <Surface key={t.id} display="flex" flexDirection="column" gap="3">
      <HStack justify="space-between" align="start">
        <Stack gap="1">
          <HStack gap="2">
            <Text fontWeight="semibold">{t.name}</Text>
            <Badge size="xs" variant="subtle" colorPalette={t.user_id ? "brand" : "gray"}>
              {t.user_id ? "Custom" : "Built-in"}
            </Badge>
          </HStack>
          <Text textStyle="sm" color="fg.muted">
            {t.description || "No description"}
          </Text>
        </Stack>
        <HStack gap="0.5">
          <Tooltip content={t.user_id ? "Duplicate" : "Duplicate and customize"}>
            <IconButton
              aria-label="Duplicate"
              size="xs"
              variant="ghost"
              onClick={() =>
                setDraft({ id: null, name: `${t.name} (copy)`, description: t.description, instructions: t.instructions })
              }
            >
              <Copy />
            </IconButton>
          </Tooltip>
          {t.user_id && (
            <>
              <Tooltip content="Edit">
                <IconButton
                  aria-label="Edit"
                  size="xs"
                  variant="ghost"
                  onClick={() => setDraft({ id: t.id, name: t.name, description: t.description, instructions: t.instructions })}
                >
                  <Pencil />
                </IconButton>
              </Tooltip>
              <Tooltip content="Delete">
                <IconButton aria-label="Delete" size="xs" variant="ghost" onClick={() => setToDelete(t)}>
                  <Trash2 />
                </IconButton>
              </Tooltip>
            </>
          )}
        </HStack>
      </HStack>
      <Box
        as="pre"
        textStyle="xs"
        color="fg.muted"
        bg="bg.subtle"
        rounded="md"
        p="3"
        whiteSpace="pre-wrap"
        fontFamily="body"
        maxH="40"
        overflow="hidden"
        flex="1"
      >
        {t.instructions}
      </Box>
    </Surface>
  );

  return (
    <Container maxW="5xl" py={{ base: "6", md: "10" }}>
      <PageHeader
        title="Templates"
        description="Reusable structures for clinical documents. Built-in templates can be duplicated and customized."
        actions={
          <Button size="sm" onClick={() => setDraft(BLANK)}>
            <Plus /> New template
          </Button>
        }
      />

      <Stack gap="8">
        <Stack gap="3">
          <Text fontWeight="semibold" textStyle="sm" color="fg.muted">
            Your templates
          </Text>
          {custom.length ? (
            <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
              {custom.map(card)}
            </SimpleGrid>
          ) : (
            <Text textStyle="sm" color="fg.subtle">
              None yet. Create one, or duplicate a built-in template to adapt it to your specialty.
            </Text>
          )}
        </Stack>
        <Stack gap="3">
          <Text fontWeight="semibold" textStyle="sm" color="fg.muted">
            Built-in
          </Text>
          <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
            {system.map(card)}
          </SimpleGrid>
        </Stack>
      </Stack>

      <Dialog.Root open={!!draft} onOpenChange={(e) => !e.open && setDraft(null)} size="lg" placement="center" scrollBehavior="inside">
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content {...SHEET_ON_PHONES}>
              <Dialog.Header>
                <Dialog.Title>{draft?.id ? "Edit template" : "New template"}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                {draft && (
                  <Stack gap="4">
                    <Field.Root required>
                      <Field.Label>Name</Field.Label>
                      <Input size="sm" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    </Field.Root>
                    <Field.Root>
                      <Field.Label>Description</Field.Label>
                      <Input
                        size="sm"
                        value={draft.description}
                        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                      />
                    </Field.Root>
                    <Field.Root required>
                      <Field.Label>Structure and instructions</Field.Label>
                      <Textarea
                        size="sm"
                        fontFamily="mono"
                        rows={12}
                        value={draft.instructions}
                        onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
                      />
                      <Field.HelperText>
                        List sections as “## Heading” with optional guidance under each. Safety rules always apply:
                        sections without information are written as “Not documented.”
                      </Field.HelperText>
                    </Field.Root>
                  </Stack>
                )}
              </Dialog.Body>
              <Dialog.Footer>
                <Button variant="outline" size="sm" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={save} loading={busy}>
                  Save template
                </Button>
              </Dialog.Footer>
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" />
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete template?"
        description="Documents already generated with it are kept."
        onConfirm={async () => {
          if (!toDelete) return;
          const res = await deleteTemplate(toDelete.id);
          if (!res.ok) return void toaster.error({ title: "Could not delete", description: res.error });
          router.refresh();
        }}
      />
    </Container>
  );
}
