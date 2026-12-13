"use client";

import {
  Alert,
  Badge,
  Box,
  Button,
  Editable,
  Flex,
  HStack,
  IconButton,
  Menu,
  Portal,
  Separator,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, getHTMLFromFragment, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Check,
  Copy,
  Download,
  Ellipsis,
  Heading2,
  Heading3,
  History,
  Italic,
  List,
  ListOrdered,
  Lock,
  Redo2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Tooltip } from "@/components/ui/tooltip";
import { TextSkeleton } from "@/components/common/Pending";
import { toaster } from "@/components/ui/toaster";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { copyRich, downloadHtml, downloadText, downloadWord, printDocument } from "@/lib/export";
import { formatDateTime, formatTime } from "@/lib/format";
import { markdownToHtml } from "@/lib/markdown";
import { streamRequest } from "@/lib/stream";
import type { ClinicalDocument } from "@/lib/types";
import {
  deleteDocument,
  finalizeDocument,
  renameDocument,
  reopenDocument,
  saveDocumentContent,
  snapshotVersion,
} from "@/server/actions/documents";
import { AiCommandBar, AiResultPanel, type AiAction, type AiRun } from "./AiAssist";
import { editorContentStyles } from "./editorStyles";
import { FinalizeDialog } from "./FinalizeDialog";
import { VersionHistoryDrawer } from "./VersionHistoryDrawer";
import { countVerifyMarkers, VerifyHighlight } from "./verifyHighlight";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: string } | { kind: "error"; message: string };

const QUICK_ACTIONS: { action: AiAction; label: string }[] = [
  { action: "rewrite", label: "Rewrite" },
  { action: "summarize", label: "Summarize" },
  { action: "expand", label: "Expand" },
  { action: "concise", label: "Concise" },
  { action: "patient_friendly", label: "Plain language" },
];

export function DocumentEditor({
  document: doc,
  streamingHtml,
  onDocumentChange,
  onDeleted,
}: {
  document: ClinicalDocument;
  /** Live HTML while the document is being generated; undefined otherwise. */
  streamingHtml?: string;
  onDocumentChange: (patch: Partial<ClinicalDocument>) => void;
  onDeleted: () => void;
}) {
  const streaming = streamingHtml !== undefined;
  const isFinal = doc.status === "final";
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [ai, setAi] = useState<AiRun | null>(null);
  const [scopedSelection, setScopedSelection] = useState<{ from: number; to: number } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reopening, setReopening] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);

  const editable = !isFinal && !streaming && ai === null;

  const autosave = useDebouncedCallback(async (html: string) => {
    setSave({ kind: "saving" });
    const res = await saveDocumentContent(doc.id, html);
    if (res.ok) {
      setSave({ kind: "saved", at: res.data ?? new Date().toISOString() });
      onDocumentChange({ content_html: html });
    } else {
      setSave({ kind: "error", message: res.error });
    }
  }, 1200);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
      Placeholder.configure({ placeholder: "Start writing, or use AI to draft from the consultation…" }),
      VerifyHighlight,
    ],
    content: streamingHtml ?? doc.content_html,
    editable,
    onUpdate: ({ editor }) => autosave(editor.getHTML()),
  });

  const verifyCount =
    useEditorState({
      editor,
      selector: ({ editor }) => (editor ? countVerifyMarkers(editor.getText()) : 0),
    }) ?? 0;

  useEffect(() => {
    editor?.setEditable(editable, false);
  }, [editor, editable]);

  // Mirror the generation stream into the editor without triggering autosave.
  useEffect(() => {
    if (editor && streamingHtml !== undefined) editor.commands.setContent(streamingHtml, { emitUpdate: false });
  }, [editor, streamingHtml]);

  // Abort an in-flight AI edit when leaving the document.
  useEffect(() => () => abortRef.current?.abort(), []);

  const currentHtml = () => editor?.getHTML() ?? doc.content_html;

  /** Runs an AI edit on `range` (a selection) or, when null, on the whole document. */
  const runAi = async (
    action: AiAction,
    instruction: string | undefined,
    label: string | undefined,
    range: { from: number; to: number } | null,
  ) => {
    if (!editor) return;
    const selectionHtml = range
      ? getHTMLFromFragment(editor.state.doc.slice(range.from, range.to).content, editor.schema)
      : undefined;

    const controller = new AbortController();
    abortRef.current = controller;
    const run: AiRun = {
      action,
      instruction,
      label: label ?? QUICK_ACTIONS.find((q) => q.action === action)?.label ?? "AI edit",
      range,
      markdown: "",
      status: "streaming",
    };
    setAi(run);
    setScopedSelection(null);

    try {
      await streamRequest(
        `/api/documents/${doc.id}/transform`,
        { action, instruction, selectionHtml, documentHtml: editor.getHTML() },
        {
          signal: controller.signal,
          onResponse: (res) => {
            if (res.headers.get("X-Simulated")) setAi((a) => (a ? { ...a, simulated: true } : a));
          },
          onText: (markdown) => setAi((a) => (a ? { ...a, markdown } : a)),
        },
      );
      setAi((a) => (a ? { ...a, status: "done" } : a));
    } catch (e) {
      if (controller.signal.aborted) return;
      setAi((a) => (a ? { ...a, status: "error", error: (e as Error).message } : a));
    }
  };

  const acceptAi = async () => {
    if (!editor || !ai) return;
    const before = editor.getHTML();
    let html = markdownToHtml(ai.markdown);
    setAi(null);
    await snapshotVersion(doc.id, before, "manual", "Before AI edit");

    if (ai.range) {
      // A single paragraph replacing an inline selection is inserted inline.
      const single = html.trim().match(/^<p>([\s\S]*)<\/p>$/);
      if (single && !single[1].includes("<p>")) html = single[1];
      editor.chain().focus().insertContentAt(ai.range, html).run();
    } else {
      editor.commands.setContent(html, { emitUpdate: true });
    }
    autosave.flush();
    await snapshotVersion(doc.id, editor.getHTML(), "ai_edit", ai.label);
    toaster.success({ title: "AI edit applied", description: "Undo with ⌘Z, or restore from version history." });
  };

  const discardAi = () => {
    abortRef.current?.abort();
    setAi(null);
  };

  const footer = isFinal
    ? `Reviewed and finalized by the clinician on ${doc.finalized_at ? formatDateTime(doc.finalized_at) : "—"}.`
    : "DRAFT — AI-assisted document, not yet reviewed and finalized by a clinician.";

  const exportActions = {
    copy: async () => {
      await copyRich(currentHtml(), editor?.getText({ blockSeparator: "\n\n" }) ?? "");
      toaster.success({ title: "Copied to clipboard" });
    },
    text: async () => {
      await navigator.clipboard.writeText(editor?.getText({ blockSeparator: "\n\n" }) ?? "");
      toaster.success({ title: "Copied as plain text" });
    },
    word: () => downloadWord(doc.title, currentHtml(), footer),
    html: () => downloadHtml(doc.title, currentHtml(), footer),
    txt: () => downloadText(doc.title, `${editor?.getText({ blockSeparator: "\n\n" }) ?? ""}\n\n${footer}`),
    print: () => printDocument(doc.title, currentHtml(), footer),
  };

  return (
    <Stack gap="0" h="full">
      {/* Header */}
      <Flex
        px={{ base: "4", md: "6" }}
        py="3"
        gap="3"
        align="center"
        justify="space-between"
        wrap="wrap"
        borderBottomWidth="1px"
        borderColor="border.muted"
      >
        <HStack gap="3" minW="0" flex="1" flexBasis={{ base: "full", md: "auto" }}>
          <Editable.Root
            key={doc.title}
            defaultValue={doc.title}
            activationMode="dblclick"
            submitMode="both"
            disabled={isFinal}
            onValueCommit={async (e) => {
              const title = e.value.trim();
              if (!title || title === doc.title) return;
              onDocumentChange({ title });
              const res = await renameDocument(doc.id, title);
              if (!res.ok) toaster.error({ title: "Could not rename", description: res.error });
            }}
            fontWeight="semibold"
            textStyle="md"
            w="auto"
            minW="0"
          >
            <Editable.Preview truncate title="Double-click to rename" />
            <Editable.Input />
          </Editable.Root>
          {isFinal ? (
            <Badge colorPalette="green" variant="subtle" size="sm">
              <Lock size={11} /> Final
            </Badge>
          ) : (
            <Badge variant="subtle" size="sm">
              Draft
            </Badge>
          )}
          <SaveIndicator state={save} streaming={streaming} />
        </HStack>

        <HStack gap="1">
          <Tooltip content="Version history">
            <IconButton aria-label="Version history" variant="ghost" size="sm" onClick={() => setHistoryOpen(true)} disabled={streaming}>
              <History />
            </IconButton>
          </Tooltip>
          <Tooltip content="Copy">
            <IconButton aria-label="Copy document" variant="ghost" size="sm" onClick={exportActions.copy} disabled={streaming}>
              <Copy />
            </IconButton>
          </Tooltip>
          <Menu.Root positioning={{ placement: "bottom-end" }}>
            <Menu.Trigger asChild>
              <IconButton aria-label="Export" variant="ghost" size="sm" disabled={streaming}>
                <Download />
              </IconButton>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content minW="52">
                  <Menu.ItemGroup>
                    <Menu.ItemGroupLabel>Export</Menu.ItemGroupLabel>
                    <Menu.Item value="text" onClick={exportActions.text}>Copy as plain text</Menu.Item>
                    <Menu.Item value="word" onClick={exportActions.word}>Download for Word (.doc)</Menu.Item>
                    <Menu.Item value="html" onClick={exportActions.html}>Download HTML</Menu.Item>
                    <Menu.Item value="txt" onClick={exportActions.txt}>Download text (.txt)</Menu.Item>
                    <Menu.Item value="print" onClick={exportActions.print}>Print or save as PDF</Menu.Item>
                  </Menu.ItemGroup>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
          {isFinal ? (
            <Button
              size="sm"
              variant="outline"
              ms="1"
              loading={reopening}
              onClick={async () => {
                setReopening(true);
                const res = await reopenDocument(doc.id);
                setReopening(false);
                if (!res.ok) return toaster.error({ title: "Could not reopen", description: res.error });
                onDocumentChange({ status: "draft", finalized_at: null });
              }}
            >
              <Unlock /> Reopen
            </Button>
          ) : (
            <Button size="sm" ms="1" onClick={() => setFinalizeOpen(true)} disabled={streaming || ai !== null}>
              <ShieldCheck /> Review
              <Box as="span" hideBelow="sm" ms="-1">
                & finalize
              </Box>
            </Button>
          )}
          <Menu.Root positioning={{ placement: "bottom-end" }}>
            <Menu.Trigger asChild>
              <IconButton aria-label="More" variant="ghost" size="sm" disabled={streaming}>
                <Ellipsis />
              </IconButton>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content>
                  <Menu.Item value="delete" color="fg.error" onClick={() => setDeleteOpen(true)}>
                    <Trash2 size={14} /> Delete document
                  </Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
        </HStack>
      </Flex>

      {/* Review banner */}
      <Box px={{ base: "4", md: "6" }} pt="4">
        {isFinal ? (
          <Alert.Root status="success" size="sm" variant="subtle">
            <Alert.Indicator />
            <Alert.Title fontWeight="normal">
              Signed off {doc.finalized_at ? formatDateTime(doc.finalized_at) : ""}. Reopen to make changes.
            </Alert.Title>
          </Alert.Root>
        ) : (
          <Alert.Root status={verifyCount > 0 ? "warning" : "info"} size="sm" variant="subtle">
            <Alert.Indicator />
            <Alert.Title fontWeight="normal">
              AI-assisted draft. Check it against the consultation before finalizing.
              {verifyCount > 0 && (
                <Text as="span" fontWeight="semibold">
                  {" "}
                  {verifyCount} item{verifyCount === 1 ? "" : "s"} marked [verify].
                </Text>
              )}
            </Alert.Title>
          </Alert.Root>
        )}
      </Box>

      {/* Toolbar */}
      {!isFinal && editor && <Toolbar editor={editor} disabled={!editable} />}

      {/* Document */}
      <Box px={{ base: "4", md: "6" }} py="4" flex="1" w="full" maxW="4xl" mx="auto">
        <Box
          px={{ base: "1", md: "4" }}
          py={{ base: "3", md: "4" }}
          minH="md"
          position="relative"
          css={{
            ...editorContentStyles,
            "& .tiptap": { outline: "none", minH: "sm" },
            "& .tiptap p.is-editor-empty:first-child::before": {
              content: "attr(data-placeholder)",
              color: "fg.subtle",
              float: "left",
              height: "0",
              pointerEvents: "none",
            },
            "& .verify-mark": { bg: "orange.subtle", color: "orange.fg", rounded: "sm", px: "0.5" },
          }}
        >
          {streaming && (
            <HStack gap="2" color="brand.fg" textStyle="xs" mb="4" aria-live="polite">
              <Spinner size="xs" />
              <Text>Drafting from the consultation…</Text>
            </HStack>
          )}
          {streaming && !streamingHtml && <TextSkeleton lines={5} />}
          <EditorContent editor={editor} />
          {editor && (
            <BubbleMenu
              editor={editor}
              shouldShow={({ editor: e, state }) => e.isEditable && !state.selection.empty}
              options={{ placement: "top", offset: 8 }}
            >
              <HStack
                gap="0.5"
                bg="bg.panel"
                borderWidth="1px"
                borderColor="border"
                rounded="lg"
                shadow="md"
                p="1"
              >
                <HStack gap="1" px="1.5" color="brand.fg">
                  <Sparkles size={14} />
                </HStack>
                {QUICK_ACTIONS.map((q) => (
                  <Button key={q.action} size="xs" variant="ghost" onClick={() => {
                      const { from, to } = editor.state.selection;
                      void runAi(q.action, undefined, undefined, { from, to });
                    }}>
                    {q.label}
                  </Button>
                ))}
                <Separator orientation="vertical" h="4" />
                <Button
                  size="xs"
                  variant="ghost"
                  color="brand.fg"
                  onClick={() => {
                    const { from, to } = editor.state.selection;
                    setScopedSelection({ from, to });
                    commandInputRef.current?.focus();
                  }}
                >
                  Ask AI…
                </Button>
              </HStack>
            </BubbleMenu>
          )}
        </Box>
      </Box>

      {/* AI assist */}
      {!isFinal && (
        <Box
          position="sticky"
          bottom="0"
          px={{ base: "4", md: "6" }}
          pb="4"
          pt="2"
          bgGradient="to-t"
          gradientFrom="bg.panel"
          gradientVia="bg.panel"
          gradientTo="transparent"
        >
          {ai && <AiResultPanel run={ai} onAccept={acceptAi} onDiscard={discardAi} onRetry={() => runAi(ai.action, ai.instruction, ai.label, ai.range)} />}
          <AiCommandBar
            inputRef={commandInputRef}
            disabled={streaming || ai !== null}
            scope={scopedSelection ? "selection" : "document"}
            onClearScope={() => setScopedSelection(null)}
            onSubmit={(instruction, label) => runAi("custom", instruction, label, scopedSelection)}
            onQuickAction={(action, label) => runAi(action, undefined, label, scopedSelection)}
          />
        </Box>
      )}

      <VersionHistoryDrawer
        documentId={doc.id}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        canRestore={!isFinal}
        onRestored={(html) => {
          editor?.commands.setContent(html, { emitUpdate: false });
          onDocumentChange({ content_html: html });
        }}
      />
      <FinalizeDialog
        open={finalizeOpen}
        onOpenChange={setFinalizeOpen}
        verifyCount={verifyCount}
        onConfirm={async () => {
          autosave.cancel(); // finalize persists the current content itself
          const html = currentHtml();
          const res = await finalizeDocument(doc.id, html, true);
          if (!res.ok) return void toaster.error({ title: "Could not finalize", description: res.error });
          onDocumentChange({ status: "final", finalized_at: res.data ?? new Date().toISOString(), content_html: html });
          setFinalizeOpen(false);
          toaster.success({ title: "Document finalized" });
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this document?"
        description="The document and its version history will be permanently deleted. The consultation is kept."
        onConfirm={async () => {
          const res = await deleteDocument(doc.id);
          if (!res.ok) return void toaster.error({ title: "Could not delete", description: res.error });
          onDeleted();
        }}
      />
    </Stack>
  );
}

function SaveIndicator({ state, streaming }: { state: SaveState; streaming: boolean }) {
  const common = { gap: "1", textStyle: "xs", color: "fg.subtle", flexShrink: 0 } as const;
  if (streaming) return null;
  if (state.kind === "saving")
    return (
      <HStack {...common}>
        <Spinner size="xs" /> Saving…
      </HStack>
    );
  if (state.kind === "saved")
    return (
      <HStack {...common}>
        <Check size={12} /> Saved {formatTime(state.at)}
      </HStack>
    );
  if (state.kind === "error")
    return (
      <Text textStyle="xs" color="fg.error" title={state.message}>
        Not saved — retrying on next edit
      </Text>
    );
  return null;
}

function Toolbar({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      ul: e.isActive("bulletList"),
      ol: e.isActive("orderedList"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const items = [
    { label: "Bold", icon: Bold, active: s.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: "Italic", icon: Italic, active: s.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: "Heading", icon: Heading2, active: s.h2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Subheading", icon: Heading3, active: s.h3, run: () => editor.chain().focus().toggleHeading({ level: 3 }).run() },
    { label: "Bullet list", icon: List, active: s.ul, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Numbered list", icon: ListOrdered, active: s.ol, run: () => editor.chain().focus().toggleOrderedList().run() },
  ];

  return (
    <HStack px={{ base: "4", md: "6" }} pt="3" gap="0.5">
      {items.map(({ label, icon: Icon, active, run }) => (
        <Tooltip key={label} content={label}>
          <IconButton
            aria-label={label}
            size="xs"
            variant={active ? "subtle" : "ghost"}
            color={active ? "fg" : "fg.muted"}
            onClick={run}
            disabled={disabled}
          >
            <Icon />
          </IconButton>
        </Tooltip>
      ))}
      <Separator orientation="vertical" h="4" mx="1" />
      <Tooltip content="Undo">
        <IconButton aria-label="Undo" size="xs" variant="ghost" color="fg.muted" onClick={() => editor.chain().focus().undo().run()} disabled={disabled || !s.canUndo}>
          <Undo2 />
        </IconButton>
      </Tooltip>
      <Tooltip content="Redo">
        <IconButton aria-label="Redo" size="xs" variant="ghost" color="fg.muted" onClick={() => editor.chain().focus().redo().run()} disabled={disabled || !s.canRedo}>
          <Redo2 />
        </IconButton>
      </Tooltip>
    </HStack>
  );
}
