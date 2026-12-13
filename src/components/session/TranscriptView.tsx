"use client";

import { Badge, Box, createSlotRecipeContext, type HTMLChakraProps, EmptyState, HStack, NativeSelect, Stack, Text, VStack } from "@chakra-ui/react";
import { AudioLines } from "lucide-react";
import { toaster } from "@/components/ui/toaster";
import { formatTimestamp } from "@/lib/format";
import type { Transcript } from "@/lib/types";
import { updateSpeakerLabels } from "@/server/actions/sessions";
import { transcriptSegmentRecipe } from "@/theme/recipes";

const { withProvider, withContext } = createSlotRecipeContext({ recipe: transcriptSegmentRecipe });
const Segment = withProvider<HTMLDivElement, HTMLChakraProps<"div"> & { tone?: "clinician" | "patient" | "other" }>("div", "root");
const SegmentMeta = withContext<HTMLDivElement, HTMLChakraProps<"div">>("div", "meta");
const SegmentSpeaker = withContext<HTMLSpanElement, HTMLChakraProps<"span">>("span", "speaker");
const SegmentTime = withContext<HTMLSpanElement, HTMLChakraProps<"span">>("span", "time");
const SegmentText = withContext<HTMLParagraphElement, HTMLChakraProps<"p">>("p", "text");

const ROLE_OPTIONS = ["Clinician", "Patient", "Family member", "Interpreter", "Other"];

function roleOf(label: string): "clinician" | "patient" | "other" {
  if (label === "Clinician") return "clinician";
  if (label === "Patient") return "patient";
  return "other";
}

export function TranscriptView({
  transcripts,
  onTranscriptsChange,
}: {
  transcripts: Transcript[];
  onTranscriptsChange: (t: Transcript[]) => void;
}) {
  if (transcripts.length === 0 || transcripts.every((t) => t.segments.length === 0)) {
    return (
      <EmptyState.Root size="sm" py="10">
        <EmptyState.Content>
          <EmptyState.Indicator>
            <AudioLines />
          </EmptyState.Indicator>
          <VStack textAlign="center">
            <EmptyState.Title>No transcript yet</EmptyState.Title>
            <EmptyState.Description>
              Record the consultation and the transcript appears here, with each speaker labelled.
            </EmptyState.Description>
          </VStack>
        </EmptyState.Content>
      </EmptyState.Root>
    );
  }

  const relabel = async (t: Transcript, speaker: number, label: string) => {
    const labels = { ...t.speaker_labels, [String(speaker)]: label };
    onTranscriptsChange(transcripts.map((x) => (x.id === t.id ? { ...x, speaker_labels: labels } : x)));
    const res = await updateSpeakerLabels(t.id, labels);
    if (!res.ok) toaster.error({ title: "Could not update speaker", description: res.error });
  };

  return (
    <Stack gap="6">
      {transcripts.map((t, idx) => {
        const speakers = [...new Set(t.segments.map((s) => s.speaker))].sort();
        const label = (n: number) => t.speaker_labels[String(n)] ?? `Speaker ${n + 1}`;
        return (
          <Stack key={t.id} gap="3">
            <HStack justify="space-between" wrap="wrap" gap="2">
              <HStack gap="2">
                <Text textStyle="xs" fontWeight="semibold" color="fg.muted" textTransform="uppercase" letterSpacing="0.05em">
                  {transcripts.length > 1 ? `Recording ${idx + 1}` : "Transcript"}
                </Text>
                {t.provider === "mock" && (
                  <Badge size="xs" colorPalette="orange" variant="subtle">
                    Synthetic demo transcript
                  </Badge>
                )}
              </HStack>
              <HStack gap="2" wrap="wrap">
                {speakers.map((n) => (
                  <HStack key={n} gap="1" textStyle="xs" color="fg.muted">
                    <Text>Speaker {n + 1}:</Text>
                    <NativeSelect.Root size="xs" width="auto" variant="subtle">
                      <NativeSelect.Field
                        aria-label={`Role of speaker ${n + 1}`}
                        value={ROLE_OPTIONS.includes(label(n)) ? label(n) : "Other"}
                        onChange={(e) => relabel(t, n, e.target.value)}
                      >
                        {ROLE_OPTIONS.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </HStack>
                ))}
              </HStack>
            </HStack>
            <Box>
              {t.segments.map((s, i) => (
                <Segment key={i} tone={roleOf(label(s.speaker))}>
                  <Box minW="0">
                    <SegmentMeta>
                      <SegmentSpeaker>{label(s.speaker)}</SegmentSpeaker>
                      <SegmentTime>{formatTimestamp(s.start)}</SegmentTime>
                    </SegmentMeta>
                    <SegmentText>{s.text}</SegmentText>
                  </Box>
                </Segment>
              ))}
            </Box>
          </Stack>
        );
      })}
      <Text textStyle="xs" color="fg.subtle">
        Automatic transcription can mishear words or speakers. Check key facts against your own recollection.
      </Text>
    </Stack>
  );
}
