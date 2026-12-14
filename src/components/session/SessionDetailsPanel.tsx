"use client";

import { Badge, Box, Collapsible, Editable, HStack, Menu, NativeSelect, Portal, Spinner, Stack, Text } from "@chakra-ui/react";
import {
  CalendarDays,
  ChevronDown,
  Ellipsis,
  FileText,
  Languages,
  LayoutTemplate,
  Lock,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import type { DocumentsState } from "@/components/documents/useDocuments";
import { formatDateTime, formatDuration, LANGUAGE_LABEL, STATUS_META } from "@/lib/format";
import type { Patient, Recording, Session, SessionLanguage } from "@/lib/types";
import { deleteSession } from "@/server/actions/sessions";
import { PatientPicker } from "./PatientPicker";
import { RECORDING_STATUS } from "./RecordingsList";

export type SessionPatch = Partial<Pick<Session, "title" | "patient_id" | "language">>;

function PanelCard({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <Collapsible.Root defaultOpen asChild>
      <Box bg="bg.panel" rounded="2xl" borderWidth="1px" borderColor="border.muted" px="4" py="3">
        <Collapsible.Trigger asChild>
          <HStack
            as="button"
            w="full"
            justify="space-between"
            cursor="pointer"
            py="1"
            css={{ "&[data-state=closed] svg": { transform: "rotate(-90deg)" } }}
          >
            <HStack gap="2">
              <Text textStyle="sm" fontWeight="semibold">
                {title}
              </Text>
              {count != null && (
                <Badge size="xs" variant="subtle">
                  {count}
                </Badge>
              )}
            </HStack>
            <Box color="fg.muted">
              <ChevronDown size={16} style={{ transition: "transform 0.15s" }} />
            </Box>
          </HStack>
        </Collapsible.Trigger>
        <Collapsible.Content>
          <Stack gap="0.5" pt="2">
            {children}
          </Stack>
        </Collapsible.Content>
      </Box>
    </Collapsible.Root>
  );
}

function Row({ icon, children, color }: { icon: React.ReactNode; children: React.ReactNode; color?: string }) {
  return (
    <HStack gap="2.5" minH="8" textStyle="sm" color={color ?? "fg"}>
      <Box color={color ?? "fg.muted"} flexShrink={0} display="grid" placeItems="center" w="4">
        {icon}
      </Box>
      <Box flex="1" minW="0">
        {children}
      </Box>
    </HStack>
  );
}

function ActionRow({
  icon,
  children,
  onClick,
  disabled,
  active,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <HStack
      as="button"
      gap="2.5"
      minH="8"
      px="1.5"
      mx="-1.5"
      rounded="md"
      textStyle="sm"
      textAlign="start"
      cursor={disabled ? "not-allowed" : "pointer"}
      opacity={disabled ? 0.5 : 1}
      bg={active ? "bg.muted" : undefined}
      _hover={disabled ? undefined : { bg: "bg.muted" }}
      onClick={disabled ? undefined : onClick}
      aria-disabled={disabled}
    >
      <Box color="fg.muted" flexShrink={0} display="grid" placeItems="center" w="4">
        {icon}
      </Box>
      <Box flex="1" minW="0">
        {children}
      </Box>
    </HStack>
  );
}

/** Right-hand panel: session facts and settings, and the session's notes. */
export function SessionDetailsPanel({
  session,
  patients,
  patient,
  locked,
  onSave,
  docs,
  hasSource,
  onCreateNote,
  onOpenNote,
  noteTabActive,
  recordings,
  onOpenRecording,
  onUpload,
  captureBusy,
}: {
  session: Session;
  patients: Patient[];
  patient: Patient | null;
  locked: boolean;
  onSave: (patch: SessionPatch) => void;
  docs: DocumentsState;
  hasSource: boolean;
  onCreateNote: () => void;
  onOpenNote: (id: string) => void;
  noteTabActive: boolean;
  recordings: Recording[];
  onOpenRecording: (id: string) => void;
  onUpload: () => void;
  captureBusy: boolean;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const status = STATUS_META[session.status];

  return (
    <Stack gap="2">
      <PanelCard title="Session">
        <Editable.Root
          key={session.title}
          defaultValue={session.title}
          onValueCommit={(e) => e.value.trim() && e.value !== session.title && onSave({ title: e.value.trim() })}
          activationMode="dblclick"
          submitMode="both"
          textStyle="sm"
          fontWeight="medium"
        >
          <Editable.Preview title="Double-click to rename" truncate w="full" />
          <Editable.Input />
        </Editable.Root>
        <PatientPicker
          variant="row"
          patients={patients}
          patient={patient}
          disabled={locked}
          onChange={(patient_id) => onSave({ patient_id })}
        />
        <Row icon={<CalendarDays size={15} />}>{formatDateTime(session.created_at)}</Row>
        <Row icon={<Timer size={15} />}>
          <Text fontVariantNumeric="tabular-nums">{formatDuration(session.duration_seconds)}</Text>
        </Row>
        <Row icon={<Languages size={15} />}>
          <NativeSelect.Root size="sm" variant="plain" width="auto" disabled={locked}>
            <NativeSelect.Field
              aria-label="Consultation language"
              value={session.language}
              onChange={(e) => onSave({ language: e.target.value as SessionLanguage })}
              ps="0"
            >
              {Object.entries(LANGUAGE_LABEL).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </Row>
        {session.consent_obtained_at ? (
          <Row icon={<ShieldCheck size={15} />} color="green.fg">
            Consent recorded ({session.consent_method})
          </Row>
        ) : (
          <Row icon={<ShieldAlert size={15} />} color="orange.fg">
            Consent not yet recorded
          </Row>
        )}
        <Row icon={<Box boxSize="2" rounded="full" bg={`${status.palette}.solid`} />}>
          <Badge colorPalette={status.palette} variant="subtle" size="sm">
            {status.label}
          </Badge>
        </Row>
        <Menu.Root positioning={{ placement: "bottom-start" }}>
          <Menu.Trigger asChild>
            <HStack as="button" gap="2.5" minH="8" px="1.5" mx="-1.5" rounded="md" textStyle="sm" _hover={{ bg: "bg.muted" }} cursor="pointer">
              <Box color="fg.muted" w="4" display="grid" placeItems="center">
                <Ellipsis size={15} />
              </Box>
              More options
            </HStack>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content>
                <Menu.Item value="delete" color="fg.error" onClick={() => setConfirmDelete(true)} disabled={locked}>
                  <Trash2 size={14} /> Delete session
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </PanelCard>

      <PanelCard title="Recordings" count={recordings.length}>
        {recordings.map((r, i) => (
          <ActionRow key={r.id} icon={<Mic size={15} />} onClick={() => onOpenRecording(r.id)}>
            <HStack justify="space-between" gap="2">
              <Text truncate>
                Recording {i + 1}
                <Text as="span" color="fg.muted" fontVariantNumeric="tabular-nums">
                  {" · "}
                  {formatDuration(r.duration_seconds ?? 0)}
                </Text>
              </Text>
              <Text
                as="span"
                textStyle="xs"
                flexShrink={0}
                color={r.status === "transcribed" ? "fg.subtle" : `${RECORDING_STATUS[r.status].palette}.fg`}
              >
                {r.status === "transcribing" ? (
                  <HStack as="span" gap="1">
                    <Spinner size="xs" /> Transcribing…
                  </HStack>
                ) : (
                  RECORDING_STATUS[r.status].label
                )}
              </Text>
            </HStack>
          </ActionRow>
        ))}
        {recordings.length === 0 && (
          <Text textStyle="xs" color="fg.subtle" py="1">
            No audio yet. Press Transcribe to record, or upload a file.
          </Text>
        )}
        <ActionRow icon={<Upload size={15} />} onClick={onUpload} disabled={captureBusy}>
          Upload an audio file
        </ActionRow>
      </PanelCard>

      <PanelCard title="Notes">
        <ActionRow icon={<LayoutTemplate size={15} />} onClick={onCreateNote} disabled={!hasSource || !!docs.generating}>
          Create from a template
        </ActionRow>
        {docs.generating?.phase === "preparing" && (
          <HStack gap="2.5" minH="8" textStyle="sm" color="fg.muted" aria-live="polite">
            <Box w="4" display="grid" placeItems="center">
              <Spinner size="xs" color="brand.fg" />
            </Box>
            <Text truncate flex="1">
              {docs.generating.title}
            </Text>
            <Text textStyle="xs" flexShrink={0}>
              Preparing…
            </Text>
          </HStack>
        )}
        {docs.documents.map((d) => (
          <ActionRow
            key={d.id}
            icon={d.status === "final" ? <Lock size={15} /> : <FileText size={15} />}
            onClick={() => onOpenNote(d.id)}
            active={noteTabActive && docs.activeId === d.id}
          >
            <HStack justify="space-between" gap="2">
              <Text truncate>{d.title}</Text>
              <Text textStyle="xs" color={d.status === "final" ? "green.fg" : "fg.subtle"} flexShrink={0}>
                {docs.streaming?.id === d.id ? (
                  <HStack as="span" gap="1" color="brand.fg">
                    <Spinner size="xs" /> Drafting…
                  </HStack>
                ) : d.status === "final" ? (
                  "Final"
                ) : (
                  "Draft"
                )}
              </Text>
            </HStack>
          </ActionRow>
        ))}
        {!hasSource && docs.documents.length === 0 && (
          <Text textStyle="xs" color="fg.subtle" pt="1">
            Transcribe the consultation or add context to create a note.
          </Text>
        )}
      </PanelCard>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this session?"
        description="Recordings, transcripts and all documents in this session will be permanently deleted."
        onConfirm={() => deleteSession(session.id)}
      />
    </Stack>
  );
}
