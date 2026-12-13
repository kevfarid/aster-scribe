"use client";

import { Box, Button, Flex, HStack, IconButton, Stack, Text } from "@chakra-ui/react";
import { Mic, Pause, Play, Square, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { toaster } from "@/components/ui/toaster";
import { useRecorder } from "@/hooks/useRecorder";
import { formatDuration } from "@/lib/format";
import type { Session } from "@/lib/types";
import { recordConsent } from "@/server/actions/sessions";
import { ConsentDialog } from "./ConsentDialog";

export type ProcessingStage = "uploading" | "transcribing" | null;

const BARS = 24;

export function Recorder({
  session,
  onSessionChange,
  processing,
  onAudioReady,
  onStateChange,
}: {
  session: Session;
  onSessionChange: React.Dispatch<React.SetStateAction<Session>>;
  processing: ProcessingStage;
  onAudioReady: (audio: { blob: Blob; mimeType: string; durationSeconds: number }) => Promise<void>;
  onStateChange: (recording: boolean) => void;
}) {
  const rec = useRecorder();
  const [consentOpen, setConsentOpen] = useState(false);
  const [pendingUpload, setPendingUpload] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const hasConsent = !!session.consent_obtained_at;
  const busy = processing !== null;

  const begin = async () => {
    try {
      await rec.start();
      onStateChange(true);
    } catch (e) {
      toaster.error({ title: "Microphone unavailable", description: (e as Error).message });
    }
  };

  const requestStart = () => (hasConsent ? begin() : (setPendingUpload(false), setConsentOpen(true)));
  const requestUpload = () => (hasConsent ? fileRef.current?.click() : (setPendingUpload(true), setConsentOpen(true)));

  const confirmConsent = async (method: "verbal" | "written") => {
    const res = await recordConsent(session.id, method);
    if (!res.ok) {
      toaster.error({ title: "Could not save consent", description: res.error });
      return;
    }
    onSessionChange((s) => ({ ...s, consent_obtained_at: res.data ?? new Date().toISOString(), consent_method: method }));
    setConsentOpen(false);
    if (pendingUpload) fileRef.current?.click();
    else await begin();
  };

  const finish = async () => {
    const out = await rec.stop();
    onStateChange(false);
    if (!out || out.blob.size === 0) return;
    await onAudioReady(out);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("audio/") && !file.type.startsWith("video/")) {
      toaster.error({ title: "Unsupported file", description: "Choose an audio file (webm, mp3, m4a, wav)." });
      return;
    }
    const durationSeconds = await new Promise<number>((resolve) => {
      const a = new Audio(URL.createObjectURL(file));
      a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : 0);
      a.onerror = () => resolve(0);
    });
    await onAudioReady({ blob: file, mimeType: file.type, durationSeconds });
  };

  const active = rec.state !== "idle";
  const statusText =
    processing === "uploading"
      ? "Uploading audio securely…"
      : processing === "transcribing"
        ? "Transcribing and identifying speakers…"
        : rec.state === "recording"
          ? "Recording"
          : rec.state === "paused"
            ? "Paused"
            : hasConsent
              ? "Ready to record"
              : "Consent required before recording";

  return (
    <Box
      rounded="xl"
      borderWidth="1px"
      borderColor={rec.state === "recording" ? "red.emphasized" : "border.muted"}
      bg={rec.state === "recording" ? "red.subtle/40" : "bg.subtle"}
      p="4"
      transition="all 0.2s"
    >
      <Flex align="center" justify="space-between" gap="4">
        <Stack gap="0.5" minW="0">
          <HStack gap="2">
            {rec.state === "recording" && (
              <Box boxSize="2" rounded="full" bg="red.solid" animation="pulse 1.4s ease-in-out infinite" />
            )}
            <Text textStyle="sm" fontWeight="medium" truncate>
              {statusText}
            </Text>
          </HStack>
          <Text textStyle="2xl" fontWeight="semibold" fontVariantNumeric="tabular-nums" letterSpacing="-0.02em">
            {formatDuration(rec.elapsed)}
          </Text>
        </Stack>

        <HStack gap="2">
          {!active ? (
            <>
              <Tooltip content="Upload an existing audio file">
                <IconButton aria-label="Upload audio" variant="outline" size="sm" onClick={requestUpload} disabled={busy}>
                  <Upload />
                </IconButton>
              </Tooltip>
              <Button onClick={requestStart} disabled={busy} loading={busy} loadingText="Processing" size="md">
                <Mic /> {session.duration_seconds > 0 ? "Record more" : "Start recording"}
              </Button>
            </>
          ) : (
            <>
              {rec.state === "recording" ? (
                <Button variant="outline" size="md" onClick={rec.pause}>
                  <Pause /> Pause
                </Button>
              ) : (
                <Button variant="outline" size="md" onClick={rec.resume}>
                  <Play /> Resume
                </Button>
              )}
              <Button colorPalette="red" size="md" onClick={finish}>
                <Square /> Stop
              </Button>
            </>
          )}
        </HStack>
      </Flex>

      {active && (
        <HStack gap="1" h="6" mt="3" align="center" aria-hidden>
          {Array.from({ length: BARS }, (_, i) => {
            const shape = Math.sin((i / (BARS - 1)) * Math.PI);
            const h = rec.state === "recording" ? Math.max(0.1, rec.level * (0.5 + shape * 0.8)) : 0.1;
            return (
              <Box
                key={i}
                flex="1"
                h={`${Math.min(100, h * 100)}%`}
                bg={rec.state === "recording" ? "red.solid" : "border.emphasized"}
                rounded="full"
                transition="height 0.08s"
              />
            );
          })}
        </HStack>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="audio/*,video/webm"
        hidden
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <ConsentDialog open={consentOpen} onOpenChange={setConsentOpen} onConfirm={confirmConsent} />
    </Box>
  );
}
