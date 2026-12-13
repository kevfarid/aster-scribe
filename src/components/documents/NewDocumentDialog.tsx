"use client";

import {
  Box,
  Button,
  CloseButton,
  Collapsible,
  Dialog,
  Field,
  Flex,
  HStack,
  Input,
  Portal,
  SegmentGroup,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import {
  CalendarCheck,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  LayoutTemplate,
  Mail,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { SHEET_ON_PHONES } from "@/components/common/dialogSheet";
import type { DocumentSettings, Template } from "@/lib/types";

export interface NewDocumentRequest {
  templateId: string;
  title: string;
  settings: DocumentSettings;
}

const CATEGORY_ICON: Record<Template["category"], LucideIcon> = {
  soap: ClipboardList,
  consultation: FileText,
  follow_up: CalendarCheck,
  letter: Mail,
  custom: LayoutTemplate,
};

const DETAIL = [
  { value: "concise", label: "Concise" },
  { value: "standard", label: "Standard" },
  { value: "detailed", label: "Detailed" },
];
const STYLE = [
  { value: "bullets", label: "Bullets" },
  { value: "mixed", label: "Mixed" },
  { value: "narrative", label: "Prose" },
];
const LANGUAGE = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
];

const labelOf = (items: { value: string; label: string }[], v: string) => items.find((i) => i.value === v)?.label ?? v;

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
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const template = templates.find((t) => t.id === templateId);
  const system = templates.filter((t) => !t.user_id);
  const custom = templates.filter((t) => t.user_id);

  const submit = () =>
    onSubmit({
      templateId,
      title: title.trim() || template?.name || "Clinical note",
      settings: { detailLevel, style, language, instructions: instructions.trim() || undefined },
    });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(e) => onOpenChange(e.open)}
      size="lg"
      placement="center"
      scrollBehavior="inside"
      onExitComplete={() => {
        setTitle("");
        setInstructions("");
        setCustomizeOpen(false);
      }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content {...SHEET_ON_PHONES} overflow="hidden">
            <Dialog.Header pb="4">
              <HStack gap="3" align="start">
                <Box
                  boxSize="10"
                  rounded="xl"
                  bg="brand.subtle"
                  color="brand.fg"
                  display="grid"
                  placeItems="center"
                  flexShrink={0}
                >
                  <Sparkles size={18} />
                </Box>
                <Stack gap="0.5">
                  <Dialog.Title textStyle="lg">Create a note</Dialog.Title>
                  <Dialog.Description textStyle="sm" color="fg.muted">
                    Drafted only from this consultation. You review it before signing off.
                  </Dialog.Description>
                </Stack>
              </HStack>
            </Dialog.Header>

            <Dialog.Body pt="0" pb="6">
              <Stack gap="6">
                <Section title="Template">
                  <TemplateList templates={system} value={templateId} onChange={setTemplateId} />
                  {custom.length > 0 && (
                    <>
                      <Text textStyle="xs" fontWeight="medium" color="fg.subtle" mt="2">
                        Your templates
                      </Text>
                      <TemplateList templates={custom} value={templateId} onChange={setTemplateId} />
                    </>
                  )}
                </Section>

                <Section title="Format">
                  <Box borderWidth="1px" borderColor="border.muted" rounded="xl" overflow="hidden">
                    <OptionRow label="Detail" hint="How much to include">
                      <Segmented items={DETAIL} value={detailLevel} onChange={(v) => setDetailLevel(v as DocumentSettings["detailLevel"])} />
                    </OptionRow>
                    <OptionRow label="Style" hint="Bullets, prose or both">
                      <Segmented items={STYLE} value={style} onChange={(v) => setStyle(v as DocumentSettings["style"])} />
                    </OptionRow>
                    <OptionRow label="Language" hint="Language of the note" last>
                      <Segmented items={LANGUAGE} value={language} onChange={(v) => setLanguage(v as DocumentSettings["language"])} />
                    </OptionRow>
                  </Box>
                </Section>

                <Collapsible.Root open={customizeOpen} onOpenChange={(e) => setCustomizeOpen(e.open)}>
                  <Collapsible.Trigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      px="2"
                      ms="-2"
                      color="fg.muted"
                      css={{ "& .chevron": { transition: "transform 0.15s" }, "&[data-state=open] .chevron": { transform: "rotate(180deg)" } }}
                    >
                      Add title or instructions
                      <ChevronDown className="chevron" />
                    </Button>
                  </Collapsible.Trigger>
                  <Collapsible.Content>
                    <Stack gap="4" pt="3">
                      <Field.Root>
                        <Field.Label textStyle="sm">Title</Field.Label>
                        <Input
                          size="sm"
                          value={title}
                          placeholder={template?.name ?? "Clinical note"}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </Field.Root>
                      <Field.Root>
                        <Field.Label textStyle="sm">Instructions</Field.Label>
                        <Textarea
                          size="sm"
                          value={instructions}
                          onChange={(e) => setInstructions(e.target.value)}
                          placeholder="e.g. Address the letter to the referring GP. Include a problem list."
                          autoresize
                          minH="20"
                          maxH="40"
                        />
                        <Field.HelperText display="flex" alignItems="center" gap="1.5">
                          <ShieldCheck size={12} /> Instructions never add anything that was not discussed.
                        </Field.HelperText>
                      </Field.Root>
                    </Stack>
                  </Collapsible.Content>
                </Collapsible.Root>
              </Stack>
            </Dialog.Body>

            <Dialog.Footer borderTopWidth="1px" borderColor="border.muted" bg="bg.subtle" py="3" justifyContent="space-between" gap="3">
              <Text textStyle="xs" color="fg.muted" truncate hideBelow="sm">
                {template?.name ?? "No template"} · {labelOf(DETAIL, detailLevel)} · {labelOf(STYLE, style)} ·{" "}
                {labelOf(LANGUAGE, language)}
              </Text>
              <HStack gap="2" ms="auto">
                <Dialog.ActionTrigger asChild>
                  <Button variant="ghost" size="sm">
                    Cancel
                  </Button>
                </Dialog.ActionTrigger>
                <Button size="sm" disabled={!templateId} onClick={submit}>
                  <Sparkles /> Generate note
                </Button>
              </HStack>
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Stack gap="2.5">
      <Text textStyle="xs" fontWeight="semibold" color="fg.muted" textTransform="uppercase" letterSpacing="0.06em">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

function TemplateList({
  templates,
  value,
  onChange,
}: {
  templates: Template[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Stack gap="1.5" role="radiogroup" aria-label="Template">
      {templates.map((t) => {
        const selected = t.id === value;
        const Icon = CATEGORY_ICON[t.category] ?? LayoutTemplate;
        return (
          <HStack
            key={t.id}
            as="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(t.id)}
            gap="3"
            px="3"
            py="2.5"
            w="full"
            textAlign="start"
            rounded="xl"
            borderWidth="1px"
            borderColor={selected ? "brand.solid" : "border.muted"}
            bg={selected ? "brand.subtle" : "bg.panel"}
            cursor="pointer"
            transition="all 0.15s"
            _hover={{ borderColor: selected ? "brand.solid" : "border.emphasized" }}
            focusVisibleRing="outside"
          >
            <Box
              boxSize="9"
              rounded="lg"
              display="grid"
              placeItems="center"
              flexShrink={0}
              bg={selected ? "brand.solid" : "bg.muted"}
              color={selected ? "brand.contrast" : "fg.muted"}
              transition="all 0.15s"
            >
              <Icon size={17} />
            </Box>
            <Stack gap="0" flex="1" minW="0">
              <Text textStyle="sm" fontWeight="medium" truncate>
                {t.name}
              </Text>
              <Text textStyle="xs" color="fg.muted" truncate>
                {t.description || "Custom template"}
              </Text>
            </Stack>
            <Box
              boxSize="5"
              rounded="full"
              flexShrink={0}
              display="grid"
              placeItems="center"
              borderWidth={selected ? "0" : "1.5px"}
              borderColor="border.emphasized"
              bg={selected ? "brand.solid" : undefined}
              color="brand.contrast"
            >
              {selected && <Check size={12} strokeWidth={3} />}
            </Box>
          </HStack>
        );
      })}
    </Stack>
  );
}

function OptionRow({ label, hint, last, children }: { label: string; hint: string; last?: boolean; children: React.ReactNode }) {
  return (
    <Flex
      direction={{ base: "column", sm: "row" }}
      align={{ base: "stretch", sm: "center" }}
      justify="space-between"
      gap={{ base: "2", sm: "4" }}
      px="4"
      py="3"
      borderBottomWidth={last ? "0" : "1px"}
      borderColor="border.muted"
    >
      <Stack gap="0">
        <Text textStyle="sm" fontWeight="medium">
          {label}
        </Text>
        <Text textStyle="xs" color="fg.muted">
          {hint}
        </Text>
      </Stack>
      {children}
    </Flex>
  );
}

function Segmented({
  items,
  value,
  onChange,
}: {
  items: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <SegmentGroup.Root
      size="sm"
      value={value}
      onValueChange={(e) => e.value && onChange(e.value)}
      w={{ base: "full", sm: "auto" }}
      flexShrink={0}
      css={{
        "& [data-part=item]": { flex: "1", justifyContent: "center", px: "3" },
        "@media (min-width: 30em)": { "& [data-part=item]": { flex: "initial" } },
        "& [data-part=item][data-state=checked]": { color: "fg", fontWeight: "medium" },
      }}
    >
      <SegmentGroup.Indicator bg="bg.panel" shadow="xs" />
      <SegmentGroup.Items items={items} />
    </SegmentGroup.Root>
  );
}
