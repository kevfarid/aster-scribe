"use client";

import { Badge, Box, HStack, IconButton, Stack, Text } from "@chakra-ui/react";
import { Play, RotateCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Tooltip } from "@/components/ui/tooltip";
import { toaster } from "@/components/ui/toaster";
import { formatDateTime, formatDuration } from "@/lib/format";
import type { Recording } from "@/lib/types";
import { deleteRecording, getRecordingUrl } from "@/server/actions/sessions";

const STATUS = {
  uploaded: { label: "Uploaded", palette: "gray" },
  transcribing: { label: "Transcribing", palette: "blue" },
  transcribed: { label: "Transcribed", palette: "green" },
  failed: { label: "Failed", palette: "red" },
} as const;

export function RecordingsList({
  recordings,
  onDeleted,
  onRetry,
  busy,
}: {
  recordings: Recording[];
  onDeleted: (id: string) => void;
  onRetry: (r: Recording) => void;
  busy: boolean;
}) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Recording | null>(null);

  if (recordings.length === 0) {
    return (
      <Text textStyle="sm" color="fg.muted" py="6" textAlign="center">
        No recordings in this session.
      </Text>
    );
  }

  const play = async (r: Recording) => {
    setLoadingId(r.id);
    const res = await getRecordingUrl(r.id);
    setLoadingId(null);
    if (!res.ok || !res.data) return toaster.error({ title: "Could not load audio", description: res.ok ? "" : res.error });
    setUrls((u) => ({ ...u, [r.id]: res.data! }));
  };

  return (
    <Stack gap="2">
      {recordings.map((r, i) => (
        <Box key={r.id} borderWidth="1px" borderColor="border.muted" rounded="lg" p="3">
          <HStack justify="space-between" gap="3">
            <Stack gap="0.5" minW="0">
              <HStack gap="2">
                <Text textStyle="sm" fontWeight="medium">
                  Recording {i + 1}
                </Text>
                <Badge size="xs" colorPalette={STATUS[r.status].palette} variant="subtle">
                  {STATUS[r.status].label}
                </Badge>
              </HStack>
              <Text textStyle="xs" color="fg.muted">
                {formatDateTime(r.created_at)} · {formatDuration(r.duration_seconds ?? 0)}
              </Text>
              {r.error && (
                <Text textStyle="xs" color="fg.error" lineClamp={2}>
                  {r.error}
                </Text>
              )}
            </Stack>
            <HStack gap="1">
              {(r.status === "failed" || r.status === "uploaded") && (
                <Tooltip content="Retry transcription">
                  <IconButton aria-label="Retry transcription" size="xs" variant="ghost" onClick={() => onRetry(r)} disabled={busy}>
                    <RotateCw />
                  </IconButton>
                </Tooltip>
              )}
              {!urls[r.id] && (
                <Tooltip content="Play">
                  <IconButton aria-label="Play recording" size="xs" variant="ghost" onClick={() => play(r)} loading={loadingId === r.id}>
                    <Play />
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip content="Delete recording">
                <IconButton aria-label="Delete recording" size="xs" variant="ghost" onClick={() => setToDelete(r)} disabled={busy}>
                  <Trash2 />
                </IconButton>
              </Tooltip>
            </HStack>
          </HStack>
          {urls[r.id] && (
            <Box mt="2">
              <audio src={urls[r.id]} controls autoPlay style={{ width: "100%", height: 32 }} />
            </Box>
          )}
        </Box>
      ))}
      <Text textStyle="xs" color="fg.subtle">
        Audio is stored in private storage and is only accessible to you.
      </Text>
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete recording?"
        description="The audio file and its transcript will be permanently deleted. Documents already drafted are kept."
        onConfirm={async () => {
          if (!toDelete) return;
          const res = await deleteRecording(toDelete.id);
          if (!res.ok) return void toaster.error({ title: "Could not delete", description: res.error });
          onDeleted(toDelete.id);
        }}
      />
    </Stack>
  );
}
