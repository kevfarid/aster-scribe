"use client";

import {
  Box,
  Button,
  CloseButton,
  Drawer,
  Flex,
  HStack,
  IconButton,
  Portal,
  Separator,
  Stack,
  useBreakpointValue,
} from "@chakra-ui/react";
import { AudioLines, ChevronLeft, FileText, ListPlus, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus, SlidersHorizontal } from "lucide-react";
import NextLink from "next/link";
import { useRef, useState } from "react";
import { DocumentsPanel } from "@/components/documents/DocumentsPanel";
import { NewDocumentDialog, type NewDocumentRequest } from "@/components/documents/NewDocumentDialog";
import { useDocuments } from "@/components/documents/useDocuments";
import { ProgressBar } from "@/components/common/Pending";
import { usePersistedToggle, useShell } from "@/components/shell/ShellContext";
import { toaster } from "@/components/ui/toaster";
import { Tooltip } from "@/components/ui/tooltip";
import type { ClinicalDocument, Patient, Recording, Session, Template, Transcript } from "@/lib/types";
import { updateSession } from "@/server/actions/sessions";
import { ConsentDialog } from "./ConsentDialog";
import { ContextPanel } from "./ContextPanel";
import { PatientPicker } from "./PatientPicker";
import { RecordControls } from "./RecordControls";
import { recordingAnchor } from "./RecordingsList";
import { SessionDetailsPanel, type SessionPatch } from "./SessionDetailsPanel";
import { TranscriptPane } from "./TranscriptPane";
import { useScribe } from "./useScribe";

export interface SessionWorkspaceProps {
  userId: string;
  initialSession: Session;
  patients: Patient[];
  initialRecordings: Recording[];
  initialTranscripts: Transcript[];
  initialDocuments: ClinicalDocument[];
  templates: Template[];
}

type Tab = "context" | "transcript" | "note";

const TABS: { value: Tab; label: string; icon: typeof AudioLines }[] = [
  { value: "context", label: "Context", icon: SlidersHorizontal },
  { value: "transcript", label: "Transcript", icon: AudioLines },
  { value: "note", label: "Note", icon: FileText },
];

export function SessionWorkspace(props: SessionWorkspaceProps) {
  const { listOpen, toggleList } = useShell();
  const wide = useBreakpointValue({ base: false, xl: true }) ?? false;
  const [panelOpen, togglePanel] = usePersistedToggle("aster.sessionPanel.open", true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [session, setSession] = useState(props.initialSession);
  const [recordings, setRecordings] = useState(props.initialRecordings);
  const [transcripts, setTranscripts] = useState(props.initialTranscripts);
  const [tab, setTab] = useState<Tab>(props.initialDocuments.length ? "note" : "transcript");
  const [createOpen, setCreateOpen] = useState(false);
  const [focusedRecording, setFocusedRecording] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const docs = useDocuments(session, props.initialDocuments, () => setSession((s) => ({ ...s, status: "documented" })));
  const scribe = useScribe({
    userId: props.userId,
    session,
    onSessionChange: setSession,
    onRecordingsChange: setRecordings,
    onTranscriptsChange: setTranscripts,
    onTranscriptReady: () => setTab("transcript"),
    onCaptureStart: () => setTab("transcript"),
    fileInputRef,
  });

  const patient = props.patients.find((p) => p.id === session.patient_id) ?? null;
  const locked = scribe.active;
  const defaultLanguage = session.language === "es" ? "es" : "en";
  const hasSource =
    transcripts.some((t) => t.segments.length > 0) ||
    session.context.trim().length > 0 ||
    session.observations.trim().length > 0;
  const canCreate = hasSource && !docs.generating;
  const working = !!docs.generating || scribe.busy;

  const save = async (patch: SessionPatch) => {
    const prev = session;
    setSession((s) => ({ ...s, ...patch }));
    const res = await updateSession(session.id, patch);
    if (!res.ok) {
      setSession((s) => ({ ...s, title: prev.title, patient_id: prev.patient_id, language: prev.language }));
      toaster.error({ title: "Could not update session", description: res.error });
    }
  };

  const generate = (req: NewDocumentRequest) => {
    setCreateOpen(false);
    setTab("note");
    void docs.generate(req);
  };

  const openNote = (id: string) => {
    docs.setActiveId(id);
    setTab("note");
    setDrawerOpen(false);
  };

  const openRecording = (id: string) => {
    setTab("transcript");
    setDrawerOpen(false);
    setFocusedRecording(id);
    // Wait for the tab to show (and the drawer to close) before scrolling.
    setTimeout(() => document.getElementById(recordingAnchor(id))?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    setTimeout(() => setFocusedRecording((cur) => (cur === id ? null : cur)), 1800);
  };

  const details = (
    <SessionDetailsPanel
      session={session}
      patients={props.patients}
      patient={patient}
      locked={locked}
      onSave={save}
      docs={docs}
      hasSource={hasSource}
      onCreateNote={() => {
        setDrawerOpen(false);
        setCreateOpen(true);
      }}
      onOpenNote={openNote}
      noteTabActive={tab === "note"}
      recordings={recordings}
      onOpenRecording={openRecording}
      onUpload={() => {
        setDrawerOpen(false);
        scribe.upload();
      }}
      captureBusy={scribe.active || scribe.busy}
    />
  );

  const panelVisible = wide && panelOpen;

  const tabs = (
    <HStack gap="0.5" role="tablist" aria-label="Session views" w="full" p={{ base: "0.5", md: "0" }} rounded="lg" bg={{ base: "bg.muted", md: "transparent" }}>
      {TABS.map(({ value, label, icon: Icon }) => {
        const selected = tab === value;
        return (
          <Button
            key={value}
            role="tab"
            aria-selected={selected}
            size="sm"
            variant="ghost"
            flex={{ base: "1", md: "initial" }}
            color={selected ? "fg" : "fg.muted"}
            bg={selected ? "bg.panel" : undefined}
            shadow={selected ? "xs" : undefined}
            _hover={{ bg: selected ? "bg.panel" : "bg.muted", color: "fg" }}
            onClick={() => setTab(value)}
          >
            <Icon /> {label}
          </Button>
        );
      })}
    </HStack>
  );

  const createButton = (
    <Tooltip content={hasSource ? "Create a note from a template" : "Transcribe or add context first"}>
      <Button
        size="sm"
        ms="1"
        onClick={() => setCreateOpen(true)}
        disabled={!canCreate}
        loading={!!docs.generating}
        aria-label="Create note"
        px={{ base: "2.5", md: "3" }}
      >
        <Plus />
        <Box as="span" hideBelow="md">
          Create
        </Box>
      </Button>
    </Tooltip>
  );

  return (
    <Flex direction="column" h="full" minH="0">
      {/* Header: one row from md; on phones a compact row plus a tab row */}
      <Stack gap="0" flexShrink={0} bg={{ base: "bg.panel", md: "transparent" }} borderBottomWidth={{ base: "1px", md: "0" }} borderColor="border.muted">
        <HStack h={{ base: "12", md: "14" }} px="2" gap="1">
          <IconButton asChild aria-label="Back to sessions" variant="ghost" size="sm" color="fg.muted" hideFrom="lg">
            <NextLink href="/sessions">
              <ChevronLeft />
            </NextLink>
          </IconButton>
          {!listOpen && (
            <Tooltip content="Show session list">
              <IconButton aria-label="Show session list" variant="ghost" size="sm" color="fg.muted" onClick={toggleList} hideBelow="lg">
                <PanelLeftOpen />
              </IconButton>
            </Tooltip>
          )}
          <Box minW="0" flexShrink={1}>
            <PatientPicker
              patients={props.patients}
              patient={patient}
              disabled={locked}
              onChange={(patient_id) => void save({ patient_id })}
            />
          </Box>
          <Separator orientation="vertical" h="5" mx="1" borderColor="border" hideBelow="md" />
          <Box hideBelow="md">{tabs}</Box>
          <Box hideBelow="md">{createButton}</Box>

          <HStack gap="2" ms="auto" ps="2" flexShrink={0}>
            <Box hideBelow="md">
              <RecordControls scribe={scribe} />
            </Box>
            <Tooltip content={panelVisible || drawerOpen ? "Hide details" : "Show details"}>
              <IconButton
                aria-label="Session details"
                variant="ghost"
                size="sm"
                color="fg.muted"
                onClick={() => (wide ? togglePanel() : setDrawerOpen(true))}
              >
                {panelVisible ? <PanelRightClose /> : <PanelRightOpen />}
              </IconButton>
            </Tooltip>
          </HStack>
        </HStack>
        <HStack hideFrom="md" px="2" pb="2" gap="1">
          <Box flex="1" minW="0">
            {tabs}
          </Box>
          {createButton}
        </HStack>
      </Stack>

      {/* Canvas + details */}
      <Flex flex="1" minH="0" gap="2" pb={{ base: "0", md: "2" }} pe={{ base: "0", md: "2" }}>
        <Box
          flex="1"
          minW="0"
          bg="bg.panel"
          rounded={{ base: "none", md: "2xl" }}
          borderWidth={{ base: "0", md: "1px" }}
          borderColor="border.muted"
          overflow="hidden"
          position="relative"
          display="flex"
          flexDirection="column"
          aria-busy={working}
        >
          <ProgressBar active={working} />
          <Box flex="1" minH="0" overflowY="auto" display="flex" flexDirection="column">
          <Box flex="1" display={tab === "context" ? "block" : "none"}>
            <Box maxW="3xl" mx="auto" px={{ base: "4", md: "8" }} py={{ base: "6", md: "10" }}>
              <ContextPanel session={session} onSessionChange={setSession} />
            </Box>
          </Box>
          <Box flex="1" display={tab === "transcript" ? "flex" : "none"} flexDirection="column">
            <TranscriptPane
              scribe={scribe}
              transcripts={transcripts}
              onTranscriptsChange={setTranscripts}
              recordings={recordings}
              onRecordingsChange={setRecordings}
              focusedRecordingId={focusedRecording}
            />
          </Box>
          <Box flex="1" minH="0" display={tab === "note" ? "block" : "none"}>
            <DocumentsPanel
              docs={docs}
              templates={props.templates}
              hasSource={hasSource}
              defaultLanguage={defaultLanguage}
              onCreate={() => setCreateOpen(true)}
            />
          </Box>

          {tab !== "note" && canCreate && docs.documents.length === 0 && !scribe.active && !scribe.busy && (
            <Box position="sticky" bottom="0" display="flex" justifyContent="center" pb="5" pt="2" pointerEvents="none">
              <Button pointerEvents="auto" shadow="md" onClick={() => setCreateOpen(true)}>
                <ListPlus /> Create note
              </Button>
            </Box>
          )}
          </Box>
        </Box>

        {panelVisible && (
          <Box w="300px" flexShrink={0} overflowY="auto">
            {details}
          </Box>
        )}
      </Flex>

      {/* Phones: thumb-reachable recording controls */}
      <Box
        hideFrom="md"
        flexShrink={0}
        px="3"
        pt="3"
        pb="calc(env(safe-area-inset-bottom) + 12px)"
        bg="bg.panel"
        borderTopWidth="1px"
        borderColor="border.muted"
      >
        <RecordControls scribe={scribe} layout="bar" />
      </Box>

      {!wide && (
        <Drawer.Root open={drawerOpen} onOpenChange={(e) => setDrawerOpen(e.open)} size={{ base: "full", sm: "sm" }}>
          <Portal>
            <Drawer.Backdrop />
            <Drawer.Positioner>
              <Drawer.Content bg="bg.sidebar">
                <Drawer.Header>
                  <Drawer.Title>Session details</Drawer.Title>
                </Drawer.Header>
                <Drawer.Body px="3">{details}</Drawer.Body>
                <Drawer.CloseTrigger asChild>
                  <CloseButton size="sm" />
                </Drawer.CloseTrigger>
              </Drawer.Content>
            </Drawer.Positioner>
          </Portal>
        </Drawer.Root>
      )}

      <NewDocumentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        templates={props.templates}
        defaultLanguage={defaultLanguage}
        onSubmit={generate}
      />
      <ConsentDialog {...scribe.consent} />
      <input ref={fileInputRef} type="file" accept="audio/*,video/webm" hidden onChange={scribe.onFileChange} />
    </Flex>
  );
}
