"use client";

import { Box, Button, CloseButton, HStack, IconButton, Input, InputGroup, Spinner, Stack, Text } from "@chakra-ui/react";
import { ArrowUp, RotateCw, Sparkles } from "lucide-react";
import { useState, type RefObject } from "react";
import { TextSkeleton } from "@/components/common/Pending";
import { markdownToHtml } from "@/lib/markdown";
import { editorContentStyles } from "./editorStyles";

export type AiAction = "rewrite" | "summarize" | "expand" | "concise" | "patient_friendly" | "custom";

export interface AiRun {
  action: AiAction;
  instruction?: string;
  label: string;
  range: { from: number; to: number } | null;
  markdown: string;
  status: "streaming" | "done" | "error";
  error?: string;
  /** True when produced by the demo-mode simulator rather than a model. */
  simulated?: boolean;
}

const DOCUMENT_SUGGESTIONS: { label: string; action: AiAction; instruction?: string }[] = [
  {
    label: "Fill gaps from transcript",
    action: "custom",
    instruction:
      "Compare the document with the source material. Add any clinically relevant information that was discussed but is missing, in the appropriate section. Do not add anything that is not in the source material.",
  },
  { label: "More concise", action: "concise" },
  {
    label: "Translate to Spanish",
    action: "custom",
    instruction: "Translate the whole document into Spanish. Keep structure, drug names, doses and [verify] markers.",
  },
  {
    label: "Translate to English",
    action: "custom",
    instruction: "Translate the whole document into English. Keep structure, drug names, doses and [verify] markers.",
  },
  {
    label: "Problem list",
    action: "custom",
    instruction:
      "Add a '## Problem list' section after the assessment that lists the problems the clinician actually identified or is investigating, keeping their certainty.",
  },
];

/** Preview of an AI edit. Nothing changes in the document until the clinician accepts it. */
export function AiResultPanel({
  run,
  onAccept,
  onDiscard,
  onRetry,
}: {
  run: AiRun;
  onAccept: () => void;
  onDiscard: () => void;
  onRetry: () => void;
}) {
  return (
    <Box
      mb="3"
      bg="bg.panel"
      borderWidth="1px"
      borderColor="brand.emphasized"
      rounded="xl"
      shadow="lg"
      overflow="hidden"
    >
      <HStack px="4" py="2.5" justify="space-between" borderBottomWidth="1px" borderColor="border.muted" bg="brand.subtle">
        <HStack gap="2" color="brand.fg" textStyle="sm" fontWeight="medium">
          {run.status === "streaming" ? <Spinner size="xs" /> : <Sparkles size={14} />}
          <Text>
            {run.label} · {run.range ? "selection" : "whole document"}
          </Text>
        </HStack>
        <CloseButton size="xs" onClick={onDiscard} aria-label="Discard AI edit" />
      </HStack>
      <Box maxH="72" overflowY="auto" px="5" py="4">
        {run.status === "error" ? (
          <Text color="fg.error" textStyle="sm">
            {run.error}
          </Text>
        ) : run.markdown ? (
          <Box css={editorContentStyles} dangerouslySetInnerHTML={{ __html: markdownToHtml(run.markdown) }} />
        ) : (
          <Stack gap="3" aria-live="polite">
            <Text color="fg.muted" textStyle="sm">
              Thinking…
            </Text>
            <TextSkeleton lines={3} />
          </Stack>
        )}
      </Box>
      <HStack px="4" py="2.5" justify="space-between" borderTopWidth="1px" borderColor="border.muted">
        <Text textStyle="xs" color="fg.muted">
          {run.simulated
            ? "Demo mode: AI edits are simulated. Set OPENAI_API_KEY for real edits."
            : "Review the suggestion before applying it."}
        </Text>
        <HStack gap="2">
          <Button size="xs" variant="ghost" onClick={onRetry} disabled={run.status === "streaming"}>
            <RotateCw /> Retry
          </Button>
          <Button size="xs" variant="outline" onClick={onDiscard}>
            Discard
          </Button>
          <Button size="xs" onClick={onAccept} disabled={run.status !== "done" || !run.markdown.trim()}>
            {run.range ? "Replace selection" : "Apply to document"}
          </Button>
        </HStack>
      </HStack>
    </Box>
  );
}

export function AiCommandBar({
  inputRef,
  disabled,
  scope,
  onClearScope,
  onSubmit,
  onQuickAction,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  disabled: boolean;
  scope: "selection" | "document";
  onClearScope: () => void;
  onSubmit: (instruction: string, label: string) => void;
  onQuickAction: (action: AiAction, label: string) => void;
}) {
  const [value, setValue] = useState("");

  const submit = () => {
    const v = value.trim();
    if (!v || disabled) return;
    onSubmit(v, v.length > 40 ? `${v.slice(0, 40)}…` : v);
    setValue("");
  };

  return (
    <Stack gap="2">
      {scope === "document" && (
        <HStack
          gap="1.5"
          wrap={{ base: "nowrap", md: "wrap" }}
          overflowX={{ base: "auto", md: "visible" }}
          mx={{ base: "-4", md: "0" }}
          px={{ base: "4", md: "0" }}
          css={{ scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}
        >
          {DOCUMENT_SUGGESTIONS.map((s) => (
            <Button
              flexShrink={0}
              key={s.label}
              size="2xs"
              variant="outline"
              rounded="full"
              bg="bg.panel"
              color="fg.muted"
              fontWeight="normal"
              disabled={disabled}
              onClick={() => (s.instruction ? onSubmit(s.instruction, s.label) : onQuickAction(s.action, s.label))}
            >
              {s.label}
            </Button>
          ))}
        </HStack>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <InputGroup
          startElement={<Sparkles size={16} />}
          startElementProps={{ color: "brand.fg" }}
          endElement={
            <HStack gap="1">
              {scope === "selection" && (
                <Button size="2xs" variant="subtle" onClick={onClearScope} title="Apply to the whole document instead">
                  Selection ×
                </Button>
              )}
              <IconButton type="submit" aria-label="Send instruction" size="xs" rounded="full" disabled={disabled || !value.trim()}>
                <ArrowUp />
              </IconButton>
            </HStack>
          }
          endElementProps={{ pe: "1.5" }}
        >
          <Input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={
              scope === "selection"
                ? "Tell AI how to change the selected text…"
                : "Ask AI to edit this document, e.g. “Make the plan a numbered list”"
            }
            bg="bg.panel"
            shadow="sm"
            size="lg"
            rounded="xl"
            disabled={disabled}
            pe={scope === "selection" ? "36" : "12"}
          />
        </InputGroup>
      </form>
    </Stack>
  );
}
