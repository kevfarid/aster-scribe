"use client";

import { Badge, Box, createSlotRecipeContext, type HTMLChakraProps, HStack, NativeSelect, Stack, Text } from "@chakra-ui/react";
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

/**
 * One transcript: speaker roles and its segments. With onSeek, each timestamp
 * jumps the recording's audio there, and currentTime highlights the segment
 * being played.
 */
export function TranscriptSegments({
  transcript: t,
  onChange,
  onSeek,
  currentTime,
}: {
  transcript: Transcript;
  onChange: (t: Transcript) => void;
  onSeek?: (seconds: number) => void;
  currentTime?: number | null;
}) {
  const speakers = [...new Set(t.segments.map((s) => s.speaker))].sort();
  const label = (n: number) => t.speaker_labels[String(n)] ?? `Speaker ${n + 1}`;

  const relabel = async (speaker: number, value: string) => {
    const labels = { ...t.speaker_labels, [String(speaker)]: value };
    onChange({ ...t, speaker_labels: labels });
    const res = await updateSpeakerLabels(t.id, labels);
    if (!res.ok) toaster.error({ title: "Could not update speaker", description: res.error });
  };

  return (
    <Stack gap="3">
      <HStack gap="2" wrap="wrap">
        {speakers.map((n) => (
          <HStack key={n} gap="1" textStyle="xs" color="fg.muted">
            <Text>Speaker {n + 1}:</Text>
            <NativeSelect.Root size="xs" width="auto" variant="subtle">
              <NativeSelect.Field
                aria-label={`Role of speaker ${n + 1}`}
                value={ROLE_OPTIONS.includes(label(n)) ? label(n) : "Other"}
                onChange={(e) => relabel(n, e.target.value)}
              >
                {ROLE_OPTIONS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
          </HStack>
        ))}
        {t.provider === "mock" && (
          <Badge size="xs" colorPalette="orange" variant="subtle">
            Synthetic demo transcript
          </Badge>
        )}
      </HStack>
      <Box>
        {t.segments.map((s, i) => {
          const active = currentTime != null && currentTime >= s.start && currentTime < s.end;
          return (
            <Segment key={i} tone={roleOf(label(s.speaker))} bg={active ? "brand.subtle" : undefined}>
              <Box minW="0">
                <SegmentMeta>
                  <SegmentSpeaker>{label(s.speaker)}</SegmentSpeaker>
                  {onSeek ? (
                    <SegmentTime
                      asChild
                      cursor="pointer"
                      rounded="sm"
                      px="1"
                      mx="-1"
                      _hover={{ color: "brand.fg", bg: "brand.subtle" }}
                    >
                      <button type="button" title="Play from here" onClick={() => onSeek(s.start)}>
                        {formatTimestamp(s.start)}
                      </button>
                    </SegmentTime>
                  ) : (
                    <SegmentTime>{formatTimestamp(s.start)}</SegmentTime>
                  )}
                </SegmentMeta>
                <SegmentText>{s.text}</SegmentText>
              </Box>
            </Segment>
          );
        })}
      </Box>
    </Stack>
  );
}
