"use client";

import { Badge, Box, Stack, Tabs } from "@chakra-ui/react";
import { FileAudio, NotebookPen, ScrollText } from "lucide-react";
import { useState } from "react";
import { toaster } from "@/components/ui/toaster";
import { uploadRecording } from "@/lib/upload";
import type { Recording, Session, Transcript } from "@/lib/types";
import { registerRecording } from "@/server/actions/sessions";
import { ContextPanel } from "./ContextPanel";
import { Recorder, type ProcessingStage } from "./Recorder";
import { RecordingsList } from "./RecordingsList";
import { TranscriptView } from "./TranscriptView";

const EXT: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "video/webm": "webm",
};

export function ScribePanel({
  userId,
  session,
  onSessionChange,
  recordings,
  onRecordingsChange,
  transcripts,
  onTranscriptsChange,
  onRecordingStateChange,
}: {
  userId: string;
  session: Session;
  onSessionChange: React.Dispatch<React.SetStateAction<Session>>;
  recordings: Recording[];
  onRecordingsChange: React.Dispatch<React.SetStateAction<Recording[]>>;
  transcripts: Transcript[];
  onTranscriptsChange: React.Dispatch<React.SetStateAction<Transcript[]>>;
  onRecordingStateChange: (recording: boolean) => void;
}) {
  const [processing, setProcessing] = useState<ProcessingStage>(null);
  const [tab, setTab] = useState("transcript");

  const transcribe = async (recording: Recording) => {
    setProcessing("transcribing");
    onRecordingsChange((rs) => rs.map((r) => (r.id === recording.id ? { ...r, status: "transcribing", error: null } : r)));
    try {
      const res = await fetch(`/api/recordings/${recording.id}/transcribe`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Transcription failed");
      const transcript = json.transcript as Transcript;
      onTranscriptsChange((ts) => [...ts.filter((t) => t.recording_id !== recording.id), transcript]);
      onRecordingsChange((rs) => rs.map((r) => (r.id === recording.id ? { ...r, status: "transcribed" } : r)));
      onSessionChange((s) => (s.status === "draft" || s.status === "recorded" ? { ...s, status: "transcribed" } : s));
      setTab("transcript");
      toaster.success({ title: "Transcript ready", description: `${transcript.segments.length} segments` });
    } catch (e) {
      const message = (e as Error).message;
      onRecordingsChange((rs) => rs.map((r) => (r.id === recording.id ? { ...r, status: "failed", error: message } : r)));
      toaster.error({
        title: "Transcription failed",
        description: `${message} The audio is saved — retry from the Recordings tab.`,
      });
    } finally {
      setProcessing(null);
    }
  };

  const handleAudio = async ({ blob, mimeType, durationSeconds }: { blob: Blob; mimeType: string; durationSeconds: number }) => {
    const baseType = mimeType.split(";")[0] || "audio/webm";
    const path = `${userId}/${session.id}/${crypto.randomUUID()}.${EXT[baseType] ?? "webm"}`;
    setProcessing("uploading");
    try {
      // Upload straight to the private bucket with the clinician's session (storage RLS applies).
      await uploadRecording(path, blob, baseType);

      const res = await registerRecording({
        sessionId: session.id,
        storagePath: path,
        mimeType: baseType,
        durationSeconds,
        sizeBytes: blob.size,
      });
      if (!res.ok || !res.data) throw new Error(res.ok ? "Could not save recording" : res.error);
      const recording = res.data;
      onRecordingsChange((rs) => [...rs, recording]);
      onSessionChange((s) => ({
        ...s,
        duration_seconds: s.duration_seconds + durationSeconds,
        status: s.status === "draft" ? "recorded" : s.status,
      }));
      await transcribe(recording);
    } catch (e) {
      setProcessing(null);
      toaster.error({ title: "Upload failed", description: (e as Error).message });
    }
  };

  const segmentCount = transcripts.reduce((n, t) => n + t.segments.length, 0);

  return (
    <Stack gap="0" h="full">
      <Box p={{ base: "4", md: "5" }} pb="0">
        <Recorder
          session={session}
          onSessionChange={onSessionChange}
          processing={processing}
          onAudioReady={handleAudio}
          onStateChange={onRecordingStateChange}
        />
      </Box>

      <Tabs.Root value={tab} onValueChange={(e) => setTab(e.value)} variant="line" size="sm" mt="3">
        <Tabs.List px={{ base: "4", md: "5" }} borderColor="border.muted">
          <Tabs.Trigger value="transcript">
            <ScrollText size={14} /> Transcript
            {segmentCount > 0 && (
              <Badge size="xs" variant="subtle">
                {segmentCount}
              </Badge>
            )}
          </Tabs.Trigger>
          <Tabs.Trigger value="context">
            <NotebookPen size={14} /> Context
          </Tabs.Trigger>
          <Tabs.Trigger value="recordings">
            <FileAudio size={14} /> Recordings
            {recordings.length > 0 && (
              <Badge size="xs" variant="subtle">
                {recordings.length}
              </Badge>
            )}
          </Tabs.Trigger>
        </Tabs.List>
        <Box px={{ base: "4", md: "5" }} pb="6">
          <Tabs.Content value="transcript">
            <TranscriptView transcripts={transcripts} onTranscriptsChange={onTranscriptsChange} />
          </Tabs.Content>
          <Tabs.Content value="context">
            <ContextPanel session={session} onSessionChange={onSessionChange} />
          </Tabs.Content>
          <Tabs.Content value="recordings">
            <RecordingsList
              recordings={recordings}
              busy={processing !== null}
              onRetry={transcribe}
              onDeleted={(id) => {
                onRecordingsChange((rs) => rs.filter((r) => r.id !== id));
                onTranscriptsChange((ts) => ts.filter((t) => t.recording_id !== id));
              }}
            />
          </Tabs.Content>
        </Box>
      </Tabs.Root>
    </Stack>
  );
}
