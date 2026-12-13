"use client";

import { Field, HStack, Spinner, Stack, Text, Textarea } from "@chakra-ui/react";
import { Check } from "lucide-react";
import { useState } from "react";
import { toaster } from "@/components/ui/toaster";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import type { Session } from "@/lib/types";
import { updateSession } from "@/server/actions/sessions";

type ContextField = "context" | "observations";

export function ContextPanel({
  session,
  onSessionChange,
}: {
  session: Session;
  onSessionChange: React.Dispatch<React.SetStateAction<Session>>;
}) {
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");

  const save = async (field: ContextField, value: string) => {
    setSaving("saving");
    const res = await updateSession(session.id, { [field]: value });
    if (!res.ok) {
      setSaving("idle");
      toaster.error({ title: "Could not save", description: res.error });
      return;
    }
    setSaving("saved");
  };
  // One debouncer per field so typing in one never drops a pending save of the other.
  const saveContext = useDebouncedCallback((v: string) => save("context", v), 800);
  const saveObservations = useDebouncedCallback((v: string) => save("observations", v), 800);

  const change = (field: ContextField, value: string) => {
    onSessionChange((s) => ({ ...s, [field]: value }));
    (field === "context" ? saveContext : saveObservations)(value);
  };

  return (
    <Stack gap="5">
      <Field.Root>
        <Field.Label>Additional context</Field.Label>
        <Textarea
          value={session.context}
          onChange={(e) => change("context", e.target.value)}
          placeholder="Referral letter, relevant history, previous results, reason for visit…"
          autoresize
          minH="32"
          maxH="80"
          textStyle="sm"
        />
        <Field.HelperText>Background you provide. Used as context when drafting documents.</Field.HelperText>
      </Field.Root>

      <Field.Root>
        <Field.Label>Clinician observations</Field.Label>
        <Textarea
          value={session.observations}
          onChange={(e) => change("observations", e.target.value)}
          placeholder="Examination findings, vital signs, your clinical impression…"
          autoresize
          minH="32"
          maxH="80"
          textStyle="sm"
        />
        <Field.HelperText>
          Your own findings. Documents present these as professional observations, kept separate from what the
          patient reported.
        </Field.HelperText>
      </Field.Root>

      <HStack gap="1.5" color="fg.subtle" textStyle="xs" h="4">
        {saving === "saving" && (
          <>
            <Spinner size="xs" /> <Text>Saving…</Text>
          </>
        )}
        {saving === "saved" && (
          <>
            <Check size={12} /> <Text>Saved</Text>
          </>
        )}
      </HStack>
    </Stack>
  );
}
