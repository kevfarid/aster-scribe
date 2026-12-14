"use client";

import { Badge, Box, Button, HStack, IconButton, Menu, Portal, Slider, Spinner, Stack, Text } from "@chakra-ui/react";
import { AlertTriangle, Download, Ellipsis, Pause, Play, RotateCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { toaster } from "@/components/ui/toaster";
import { formatDateTime, formatDuration } from "@/lib/format";
import type { Recording, Transcript } from "@/lib/types";
import { deleteRecording, getRecordingUrl } from "@/server/actions/sessions";
import { TranscriptSegments } from "./TranscriptView";
import { useAudioPlayer } from "./useAudioPlayer";

export const RECORDING_STATUS = {
  uploaded: { label: "Not transcribed", palette: "gray" },
  transcribing: { label: "Transcribing", palette: "blue" },
  transcribed: { label: "Transcribed", palette: "green" },
  failed: { label: "Failed", palette: "red" },
} as const;

export const recordingAnchor = (id: string) => `recording-${id}`;

/** Every recording of the session as a card: its audio player, status and transcript. */
export function RecordingsList({
  recordings,
  transcripts,
  onTranscriptsChange,
  onDeleted,
  onRetry,
  busy,
  focusedId,
}: {
  recordings: Recording[];
  transcripts: Transcript[];
  onTranscriptsChange: React.Dispatch<React.SetStateAction<Transcript[]>>;
  onDeleted: (id: string) => void;
  onRetry: (r: Recording) => void;
  busy: boolean;
  focusedId: string | null;
}) {
  const [toDelete, setToDelete] = useState<Recording | null>(null);
  const updateTranscript = (t: Transcript) => onTranscriptsChange((ts) => ts.map((x) => (x.id === t.id ? t : x)));
  const known = new Set(recordings.map((r) => r.id));
  // Transcripts whose recording is gone (or never had one) still show, without audio.
  const orphans = transcripts.filter((t) => t.segments.length > 0 && (!t.recording_id || !known.has(t.recording_id)));

  return (
    <Stack gap="3">
      {recordings.map((r, i) => (
        <RecordingCard
          key={r.id}
          recording={r}
          index={i}
          transcript={transcripts.find((t) => t.recording_id === r.id) ?? null}
          onTranscriptChange={updateTranscript}
          onRetry={() => onRetry(r)}
          onDelete={() => setToDelete(r)}
          busy={busy}
          focused={focusedId === r.id}
        />
      ))}
      {orphans.map((t) => (
        <Box key={t.id} borderWidth="1px" borderColor="border.muted" rounded="xl" p="4">
          <Text textStyle="xs" color="fg.subtle" mb="3">
            No audio is stored for this transcript.
          </Text>
          <TranscriptSegments transcript={t} onChange={updateTranscript} />
        </Box>
      ))}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete recording?"
        description="The audio file and its transcript will be permanently deleted. Notes already drafted are kept."
        onConfirm={async () => {
          if (!toDelete) return;
          const res = await deleteRecording(toDelete.id);
          if (!res.ok) return void toaster.error({ title: "Could not delete", description: res.error });
          onDeleted(toDelete.id);
          toaster.success({ title: "Recording deleted" });
        }}
      />
    </Stack>
  );
}

function RecordingCard({
  recording: r,
  index,
  transcript,
  onTranscriptChange,
  onRetry,
  onDelete,
  busy,
  focused,
}: {
  recording: Recording;
  index: number;
  transcript: Transcript | null;
  onTranscriptChange: (t: Transcript) => void;
  onRetry: () => void;
  onDelete: () => void;
  busy: boolean;
  focused: boolean;
}) {
  const player = useAudioPlayer(r.id, r.duration_seconds ?? 0);
  const [downloading, setDownloading] = useState(false);
  const status = RECORDING_STATUS[r.status];
  const canRetry = r.status === "failed" || r.status === "uploaded";
  const max = Math.max(player.duration, 1);

  const download = async () => {
    setDownloading(true);
    try {
      const res = await getRecordingUrl(r.id);
      if (!res.ok || !res.data) throw new Error(res.ok ? "Not found" : res.error);
      const blob = await fetch(res.data).then((x) => {
        if (!x.ok) throw new Error("Download failed");
        return x.blob();
      });
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `recording-${index + 1}-${r.created_at.slice(0, 10)}.${r.storage_path.split(".").pop() ?? "webm"}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      toaster.error({ title: "Could not download audio", description: (e as Error).message });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Box
      id={recordingAnchor(r.id)}
      scrollMarginTop="4"
      borderWidth="1px"
      borderColor={focused ? "brand.solid" : "border.muted"}
      boxShadow={focused ? "0 0 0 3px var(--chakra-colors-brand-subtle)" : undefined}
      transition="border-color 0.3s, box-shadow 0.3s"
      rounded="xl"
      overflow="hidden"
    >
      {/* Player */}
      <HStack gap="3" p="3" bg="bg.subtle" align="center">
        <IconButton
          aria-label={player.playing ? `Pause recording ${index + 1}` : `Play recording ${index + 1}`}
          rounded="full"
          size="md"
          colorPalette="brand"
          onClick={() => void player.toggle()}
          loading={player.loading}
          flexShrink={0}
        >
          {player.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </IconButton>
        <Stack gap="1.5" flex="1" minW="0">
          <HStack justify="space-between" gap="2">
            <HStack gap="2" minW="0">
              <Text textStyle="sm" fontWeight="semibold" truncate>
                Recording {index + 1}
              </Text>
              <Badge size="xs" colorPalette={status.palette} variant="subtle" flexShrink={0}>
                {r.status === "transcribing" && <Spinner size="xs" />}
                {status.label}
              </Badge>
            </HStack>
            <Text textStyle="xs" color="fg.muted" fontVariantNumeric="tabular-nums" flexShrink={0}>
              {formatDuration(player.current)} / {formatDuration(player.duration)}
            </Text>
          </HStack>
          <Slider.Root
            size="sm"
            min={0}
            max={max}
            step={0.1}
            value={[Math.min(player.current, max)]}
            onValueChange={(e) => void player.seek(e.value[0])}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb index={0} aria-label={`Position in recording ${index + 1}`}>
                <Slider.HiddenInput />
              </Slider.Thumb>
            </Slider.Control>
          </Slider.Root>
          <Text textStyle="xs" color="fg.subtle" truncate>
            {formatDateTime(r.created_at)}
          </Text>
        </Stack>
        <Menu.Root positioning={{ placement: "bottom-end" }}>
          <Menu.Trigger asChild>
            <IconButton aria-label={`Options for recording ${index + 1}`} size="sm" variant="ghost" color="fg.muted" alignSelf="start" loading={downloading}>
              <Ellipsis />
            </IconButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content>
                <Menu.Item value="download" onClick={() => void download()}>
                  <Download size={14} /> Download audio
                </Menu.Item>
                {canRetry && (
                  <Menu.Item value="retry" onClick={onRetry} disabled={busy}>
                    <RotateCw size={14} /> Transcribe again
                  </Menu.Item>
                )}
                <Menu.Separator />
                <Menu.Item value="delete" color="fg.error" onClick={onDelete} disabled={busy}>
                  <Trash2 size={14} /> Delete recording
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </HStack>

      {/* Transcript or why there is none */}
      <Box px={{ base: "3", md: "4" }} py="4">
        {r.status === "transcribing" ? (
          <HStack gap="2" textStyle="sm" color="fg.muted">
            <Spinner size="sm" color="brand.fg" />
            <Text>Converting speech to text and identifying speakers…</Text>
          </HStack>
        ) : transcript && transcript.segments.length > 0 ? (
          <TranscriptSegments
            transcript={transcript}
            onChange={onTranscriptChange}
            onSeek={(t) => void player.seek(t, true)}
            currentTime={player.playing ? player.current : null}
          />
        ) : canRetry ? (
          <Stack gap="3" align="start">
            <HStack gap="2" align="start" textStyle="sm" color={r.status === "failed" ? "fg.error" : "fg.muted"}>
              {r.status === "failed" && <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />}
              <Text>
                {r.status === "failed"
                  ? (r.error ?? "Transcription failed.") + " The audio is saved."
                  : "The audio is saved but has not been transcribed yet."}
              </Text>
            </HStack>
            <Button size="sm" variant="outline" onClick={onRetry} disabled={busy}>
              <RotateCw /> {r.status === "failed" ? "Retry transcription" : "Transcribe"}
            </Button>
          </Stack>
        ) : (
          <Text textStyle="sm" color="fg.muted">
            No speech was detected in this recording.
          </Text>
        )}
      </Box>
    </Box>
  );
}
