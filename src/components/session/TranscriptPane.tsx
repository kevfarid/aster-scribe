"use client";

import { Badge, Box, Button, HStack, Spinner, Stack, Text } from "@chakra-ui/react";
import { AudioLines, Clock, ShieldAlert, Upload } from "lucide-react";
import { formatDuration } from "@/lib/format";
import type { Recording, Transcript } from "@/lib/types";
import { RecordingsList } from "./RecordingsList";
import type { ScribeState } from "./useScribe";

const BARS = 32;

/** Centre canvas for the Transcript tab: live capture state, then each recording with its audio and transcript. */
export function TranscriptPane({
  scribe,
  transcripts,
  onTranscriptsChange,
  recordings,
  onRecordingsChange,
  focusedRecordingId,
}: {
  scribe: ScribeState;
  transcripts: Transcript[];
  onTranscriptsChange: React.Dispatch<React.SetStateAction<Transcript[]>>;
  recordings: Recording[];
  onRecordingsChange: React.Dispatch<React.SetStateAction<Recording[]>>;
  focusedRecordingId: string | null;
}) {
  const hasTranscript = transcripts.some((t) => t.segments.length > 0);
  const hasContent = recordings.length > 0 || hasTranscript;
  const live = scribe.active || scribe.busy;

  return (
    <Stack gap="6" maxW="3xl" mx="auto" w="full" px={{ base: "4", md: "8" }} py={{ base: "6", md: "10" }} minH="full">
      {live ? (
        <LiveState scribe={scribe} compact={hasContent} />
      ) : (
        !hasContent && <IdleState scribe={scribe} />
      )}

      {hasContent && (
        <Stack gap="3">
          <HStack justify="space-between" gap="2">
            <HStack gap="2">
              <Text textStyle="md" fontWeight="semibold">
                {recordings.length > 0 ? "Recordings" : "Transcript"}
              </Text>
              {recordings.length > 0 && (
                <Badge size="sm" variant="subtle">
                  {recordings.length}
                </Badge>
              )}
            </HStack>
            <Button size="xs" variant="ghost" color="fg.muted" onClick={scribe.upload} disabled={live}>
              <Upload /> Upload audio
            </Button>
          </HStack>
          <RecordingsList
            recordings={recordings}
            transcripts={transcripts}
            onTranscriptsChange={onTranscriptsChange}
            busy={scribe.busy}
            onRetry={scribe.retry}
            focusedId={focusedRecordingId}
            onDeleted={(id) => {
              onRecordingsChange((rs) => rs.filter((r) => r.id !== id));
              onTranscriptsChange((ts) => ts.filter((t) => t.recording_id !== id));
            }}
          />
          <Text textStyle="xs" color="fg.subtle">
            Audio is kept in private storage only you can access. Click a timestamp to hear that moment. Automatic transcription can
            mishear words or speakers, so check key facts.
          </Text>
        </Stack>
      )}
    </Stack>
  );
}

function CenterMessage({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <Stack align="center" textAlign="center" gap="3" py={{ base: "12", md: "24" }} my="auto">
      <Box color="fg.muted">{icon}</Box>
      <Text textStyle="2xl" fontWeight="semibold" letterSpacing="-0.02em">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

function IdleState({ scribe }: { scribe: ScribeState }) {
  return (
    <CenterMessage icon={<AudioLines size={40} strokeWidth={1.5} />} title="Ready to transcribe">
      <Text color="fg.muted" textStyle="sm" maxW="sm">
        Press Transcribe to record the consultation, or upload an audio file from its menu. Each recording and its transcript
        appear here.
      </Text>
      {!scribe.hasConsent && (
        <HStack gap="1.5" color="orange.fg" textStyle="xs">
          <ShieldAlert size={14} />
          <Text>You will be asked to confirm patient consent first.</Text>
        </HStack>
      )}
      <HStack gap="2" mt="2" hideBelow="md">
        <Button colorPalette="green" onClick={scribe.start}>
          <AudioLines /> Transcribe
        </Button>
        <Button variant="outline" bg="bg.panel" onClick={scribe.upload}>
          <Upload /> Upload audio
        </Button>
      </HStack>
    </CenterMessage>
  );
}

function LiveState({ scribe, compact }: { scribe: ScribeState; compact: boolean }) {
  const { rec, processing } = scribe;

  if (processing) {
    const title = processing === "uploading" ? "Uploading audio securely" : "Transcribing";
    const body =
      processing === "uploading" ? "Saving the recording to private storage…" : "Converting speech to text and identifying speakers…";
    return compact ? (
      <HStack gap="3" p="4" rounded="xl" bg="bg.subtle">
        <Spinner size="sm" color="brand.fg" />
        <Text textStyle="sm">{body}</Text>
      </HStack>
    ) : (
      <CenterMessage icon={<Spinner size="xl" color="brand.fg" />} title={title}>
        <Text color="fg.muted" textStyle="sm">
          {body}
        </Text>
      </CenterMessage>
    );
  }

  if (rec.state === "paused") {
    return compact ? (
      <HStack gap="3" p="4" rounded="xl" bg="bg.subtle" color="fg.muted">
        <Clock size={16} />
        <Text textStyle="sm">Recording paused at {formatDuration(rec.elapsed)}. Resume, or end it to transcribe.</Text>
      </HStack>
    ) : (
      <CenterMessage icon={<Clock size={40} strokeWidth={1.5} />} title="Recording paused">
        <Text color="fg.muted" textStyle="sm">
          Resume, or end the recording to transcribe it.
        </Text>
      </CenterMessage>
    );
  }

  const bars = (
    <HStack gap="1" h="10" w="full" maxW="sm" align="center" aria-hidden>
      {Array.from({ length: BARS }, (_, i) => {
        const shape = Math.sin((i / (BARS - 1)) * Math.PI);
        const h = Math.max(0.08, rec.level * (0.5 + shape * 0.8));
        return <Box key={i} flex="1" h={`${Math.min(100, h * 100)}%`} bg="red.solid" rounded="full" transition="height 0.08s" />;
      })}
    </HStack>
  );

  return compact ? (
    <HStack gap="4" p="4" rounded="xl" bg="red.subtle/40" borderWidth="1px" borderColor="red.muted">
      <Text textStyle="sm" fontWeight="medium" color="red.fg" flexShrink={0}>
        Recording · {formatDuration(rec.elapsed)}
      </Text>
      {bars}
    </HStack>
  ) : (
    <CenterMessage
      icon={<Box boxSize="3" rounded="full" bg="red.solid" animation="pulse 1.4s ease-in-out infinite" />}
      title={`Listening · ${formatDuration(rec.elapsed)}`}
    >
      {bars}
      <Text color="fg.muted" textStyle="sm">
        Speak naturally. End the recording to get the transcript.
      </Text>
    </CenterMessage>
  );
}
