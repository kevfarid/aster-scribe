"use client";

import {
  Badge,
  Button,
  CloseButton,
  Dialog,
  Field,
  Input,
  Portal,
  RadioCard,
  SegmentGroup,
  SimpleGrid,
  Stack,
  Textarea,
} from "@chakra-ui/react";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import type { DocumentSettings, Template } from "@/lib/types";

export interface NewDocumentRequest {
  templateId: string;
  title: string;
  settings: DocumentSettings;
}

export function NewDocumentDialog({
  open,
  onOpenChange,
  templates,
  defaultLanguage,
  defaultTemplateId,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: Template[];
  defaultLanguage: "en" | "es";
  defaultTemplateId?: string;
  onSubmit: (req: NewDocumentRequest) => void;
}) {
  const [templateId, setTemplateId] = useState(defaultTemplateId ?? templates[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [detailLevel, setDetailLevel] = useState<DocumentSettings["detailLevel"]>("standard");
  const [style, setStyle] = useState<DocumentSettings["style"]>("mixed");
  const [language, setLanguage] = useState<DocumentSettings["language"]>(defaultLanguage);
  const [instructions, setInstructions] = useState("");

  const template = templates.find((t) => t.id === templateId);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(e) => onOpenChange(e.open)}
      size={{ base: "full", md: "lg" }}
      scrollBehavior="inside"
      onExitComplete={() => {
        setTitle("");
        setInstructions("");
      }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Generate a document</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="5">
                <RadioCard.Root value={templateId} onValueChange={(e) => e.value && setTemplateId(e.value)} size="sm">
                  <RadioCard.Label>Template</RadioCard.Label>
                  <SimpleGrid columns={{ base: 1, sm: 2 }} gap="2">
                    {templates.map((t) => (
                      <RadioCard.Item key={t.id} value={t.id}>
                        <RadioCard.ItemHiddenInput />
                        <RadioCard.ItemControl>
                          <RadioCard.ItemContent>
                            <RadioCard.ItemText>
                              {t.name}{" "}
                              {t.user_id && (
                                <Badge size="xs" variant="subtle" ms="1">
                                  Custom
                                </Badge>
                              )}
                            </RadioCard.ItemText>
                            <RadioCard.ItemDescription lineClamp={2}>{t.description}</RadioCard.ItemDescription>
                          </RadioCard.ItemContent>
                          <RadioCard.ItemIndicator />
                        </RadioCard.ItemControl>
                      </RadioCard.Item>
                    ))}
                  </SimpleGrid>
                </RadioCard.Root>

                <Field.Root>
                  <Field.Label>Document title</Field.Label>
                  <Input
                    size="sm"
                    value={title}
                    placeholder={template?.name ?? "Clinical note"}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </Field.Root>

                <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
                  <Field.Root>
                    <Field.Label>Detail</Field.Label>
                    <SegmentGroup.Root
                      size="sm"
                      w="full"
                      css={{ "& [data-part=item]": { flex: "1", justifyContent: "center" } }}
                      value={detailLevel}
                      onValueChange={(e) => e.value && setDetailLevel(e.value as DocumentSettings["detailLevel"])}
                    >
                      <SegmentGroup.Indicator />
                      <SegmentGroup.Items
                        items={[
                          { value: "concise", label: "Concise" },
                          { value: "standard", label: "Standard" },
                          { value: "detailed", label: "Detailed" },
                        ]}
                      />
                    </SegmentGroup.Root>
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>Style</Field.Label>
                    <SegmentGroup.Root
                      size="sm"
                      w="full"
                      css={{ "& [data-part=item]": { flex: "1", justifyContent: "center" } }}
                      value={style}
                      onValueChange={(e) => e.value && setStyle(e.value as DocumentSettings["style"])}
                    >
                      <SegmentGroup.Indicator />
                      <SegmentGroup.Items
                        items={[
                          { value: "bullets", label: "Bullets" },
                          { value: "mixed", label: "Mixed" },
                          { value: "narrative", label: "Prose" },
                        ]}
                      />
                    </SegmentGroup.Root>
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>Language</Field.Label>
                    <SegmentGroup.Root
                      size="sm"
                      w="full"
                      css={{ "& [data-part=item]": { flex: "1", justifyContent: "center" } }}
                      value={language}
                      onValueChange={(e) => e.value && setLanguage(e.value as DocumentSettings["language"])}
                    >
                      <SegmentGroup.Indicator />
                      <SegmentGroup.Items
                        items={[
                          { value: "en", label: "English" },
                          { value: "es", label: "Español" },
                        ]}
                      />
                    </SegmentGroup.Root>
                  </Field.Root>
                </SimpleGrid>

                <Field.Root>
                  <Field.Label>Additional instructions (optional)</Field.Label>
                  <Textarea
                    size="sm"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="e.g. Address the letter to the referring GP. Include a problem list."
                    autoresize
                    maxH="40"
                  />
                  <Field.HelperText>
                    Instructions never override the safety rules: nothing is added that was not discussed.
                  </Field.HelperText>
                </Field.Root>
              </Stack>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button variant="outline" size="sm">
                  Cancel
                </Button>
              </Dialog.ActionTrigger>
              <Button
                size="sm"
                disabled={!templateId}
                onClick={() =>
                  onSubmit({
                    templateId,
                    title: title.trim() || template?.name || "Clinical note",
                    settings: { detailLevel, style, language, instructions: instructions.trim() || undefined },
                  })
                }
              >
                <Sparkles /> Generate
              </Button>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
