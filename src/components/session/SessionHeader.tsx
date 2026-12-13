"use client";

import {
  Badge,
  Editable,
  Flex,
  HStack,
  IconButton,
  Menu,
  NativeSelect,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { CalendarDays, Ellipsis, ShieldCheck, ShieldAlert, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { toaster } from "@/components/ui/toaster";
import { ageFromDob, formatDateTime, LANGUAGE_LABEL, STATUS_META } from "@/lib/format";
import type { Patient, Session, SessionLanguage } from "@/lib/types";
import { deleteSession, updateSession } from "@/server/actions/sessions";

export function SessionHeader({
  session,
  onSessionChange,
  patients,
  patient,
  locked,
}: {
  session: Session;
  onSessionChange: React.Dispatch<React.SetStateAction<Session>>;
  patients: Patient[];
  patient: Patient | null;
  locked: boolean;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = async (patch: Partial<Pick<Session, "title" | "patient_id" | "language">>) => {
    const prev = session;
    onSessionChange((s) => ({ ...s, ...patch }));
    const res = await updateSession(session.id, patch);
    if (!res.ok) {
      onSessionChange((s) => ({ ...s, title: prev.title, patient_id: prev.patient_id, language: prev.language }));
      toaster.error({ title: "Could not update session", description: res.error });
    }
  };

  const status = STATUS_META[session.status];
  const age = ageFromDob(patient?.date_of_birth ?? null);

  return (
    <Flex
      px={{ base: "4", md: "6" }}
      py="3"
      gap="4"
      borderBottomWidth="1px"
      borderColor="border.muted"
      bg="bg.panel"
      justify="space-between"
      align="center"
      wrap="wrap"
      flexShrink={0}
    >
      <Stack gap="1.5" minW="0" flex="1">
        <HStack gap="2" minW="0">
          <Editable.Root
            key={session.title}
            defaultValue={session.title}
            onValueCommit={(e) => e.value.trim() && e.value !== session.title && save({ title: e.value.trim() })}
            activationMode="dblclick"
            submitMode="both"
            textStyle="lg"
            fontWeight="semibold"
            letterSpacing="-0.01em"
            w="auto"
            minW="0"
          >
            <Editable.Preview title="Double-click to rename" truncate />
            <Editable.Input />
          </Editable.Root>
          <Badge colorPalette={status.palette} variant="subtle" size="sm">
            {status.label}
          </Badge>
        </HStack>

        <HStack gap="4" color="fg.muted" textStyle="xs" wrap="wrap">
          <HStack gap="1.5">
            <UserRound size={14} />
            <NativeSelect.Root size="xs" variant="plain" width="auto" disabled={locked}>
              <NativeSelect.Field
                aria-label="Patient"
                value={session.patient_id ?? ""}
                onChange={(e) => save({ patient_id: e.target.value || null })}
                fontWeight="medium"
                color="fg"
                ps="0"
              >
                <option value="">No patient selected</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
            {patient && (
              <Text>
                {[age !== null ? `${age}y` : null, patient.sex && patient.sex !== "unknown" ? patient.sex : null]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            )}
          </HStack>

          <HStack gap="1.5">
            <CalendarDays size={14} />
            <Text>{formatDateTime(session.created_at)}</Text>
          </HStack>

          <NativeSelect.Root size="xs" variant="plain" width="auto" disabled={locked}>
            <NativeSelect.Field
              aria-label="Consultation language"
              value={session.language}
              onChange={(e) => save({ language: e.target.value as SessionLanguage })}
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

          {session.consent_obtained_at ? (
            <HStack gap="1" color="green.fg">
              <ShieldCheck size={14} />
              <Text>Consent recorded ({session.consent_method})</Text>
            </HStack>
          ) : (
            <HStack gap="1" color="orange.fg">
              <ShieldAlert size={14} />
              <Text>Recording consent not yet recorded</Text>
            </HStack>
          )}
        </HStack>
      </Stack>

      <Menu.Root positioning={{ placement: "bottom-end" }}>
        <Menu.Trigger asChild>
          <IconButton aria-label="Session options" variant="ghost" size="sm" color="fg.muted">
            <Ellipsis />
          </IconButton>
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

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this session?"
        description="Recordings, transcripts and all documents in this session will be permanently deleted."
        onConfirm={() => deleteSession(session.id)}
      />
    </Flex>
  );
}
