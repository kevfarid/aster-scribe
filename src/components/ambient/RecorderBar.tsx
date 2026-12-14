"use client";

import { Box, HStack, Spinner, Stack, Text } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";

/**
 * Full-width recorder bar built around Corti's `<corti-ambient>` element.
 *
 * The element itself is fixed at roughly 98×46 px and ignores width and
 * font-size, so it cannot be stretched. Instead its own card chrome is removed
 * through the documented CSS custom properties and it is dropped into this bar
 * as the record control, with the status, elapsed time and live level meter
 * filling the rest of the row.
 */
export function RecorderBar({
  hostRef,
  booting,
  recordingState,
  processing,
  audioLevel,
}: {
  /** The effect in AmbientScribe inserts <corti-ambient> into this node. */
  hostRef: React.RefObject<HTMLDivElement | null>;
  booting: boolean;
  recordingState: string;
  processing: boolean;
  /** 0–1, from the component's audio-level-changed event. */
  audioLevel: number;
}) {
  const recording = recordingState === "recording";
  const elapsed = useElapsed(recording);

  const status = booting
    ? "Preparing the microphone…"
    : recording
      ? "Recording the consultation"
      : processing
        ? "Processing the audio"
        : recordingState === "initializing"
          ? "Connecting to Corti"
          : recordingState === "stopping"
            ? "Finishing the recording"
            : "Ready to record";

  const hint = booting
    ? "Setting up a secure connection"
    : recording
      ? "Speak normally — the transcript appears below as you talk"
      : processing
        ? "The note is written as soon as Corti finishes"
        : "English (US) · the note follows the template you picked";

  return (
    <HStack
      gap={{ base: "3", md: "4" }}
      px={{ base: "3", md: "4" }}
      py="3"
      w="full"
      rounded="2xl"
      borderWidth="1px"
      borderColor={recording ? "red.solid" : "border.muted"}
      bg={recording ? "red.subtle" : "bg.subtle"}
      transition="background 0.2s, border-color 0.2s"
      aria-live="polite"
    >
      {/* Corti's own control, stripped of its card chrome and painted in the app's colours. */}
      <Box
        ref={hostRef}
        flexShrink={0}
        display={booting ? "none" : "block"}
        css={{
          "& corti-ambient": {
            "--card-background": "transparent",
            "--card-border-color": "transparent",
            "--card-box-shadow": "none",
            "--card-padding": "0",
            "--card-border-radius": "12px",
            "--card-inner-border-radius": "10px",
            "--component-font-family": "inherit",
            "--component-text-color": "currentColor",
            "--action-plain-background": "transparent",
            "--action-plain-background-hover": "var(--chakra-colors-bg-muted)",
            "--action-accent-background": "var(--chakra-colors-brand-solid)",
            "--action-accent-background-hover": "var(--chakra-colors-brand-fg)",
            "--action-accent-text-color": "var(--chakra-colors-brand-contrast)",
            "--action-red-background": "var(--chakra-colors-red-solid)",
            "--action-red-background-hover": "var(--chakra-colors-red-fg)",
            "--action-red-text-color": "white",
          },
        }}
      />
      {booting && (
        <Box flexShrink={0} boxSize="11" rounded="xl" bg="bg.muted" display="grid" placeItems="center">
          <Spinner size="sm" color="brand.fg" />
        </Box>
      )}

      <Stack gap="0.5" flex="1" minW="0">
        <HStack gap="2">
          {recording && <PulsingDot />}
          <Text textStyle="sm" fontWeight="medium" truncate>
            {status}
          </Text>
        </HStack>
        <Text textStyle="xs" color="fg.muted" truncate>
          {hint}
        </Text>
      </Stack>

      <LevelMeter level={audioLevel} active={recording} />

      <Text
        textStyle="sm"
        fontVariantNumeric="tabular-nums"
        color={recording ? "red.fg" : "fg.muted"}
        fontWeight={recording ? "semibold" : "normal"}
        flexShrink={0}
      >
        {formatElapsed(elapsed)}
      </Text>
    </HStack>
  );
}

/** Twelve bars that follow the microphone level; flat and dimmed when idle. */
function LevelMeter({ level, active }: { level: number; active: boolean }) {
  const bars = 12;
  return (
    <HStack gap="1" h="7" align="center" flexShrink={0} hideBelow="sm" aria-hidden>
      {Array.from({ length: bars }, (_, i) => {
        // Bars near the middle react most, so the meter reads as a waveform.
        const weight = 1 - Math.abs(i - (bars - 1) / 2) / bars;
        const height = active ? 3 + Math.min(level * 2.2, 1) * 25 * weight : 3;
        return (
          <Box
            key={i}
            w="0.5"
            h={`${height}px`}
            rounded="full"
            bg={active ? "red.solid" : "border.emphasized"}
            transition="height 0.1s linear, background 0.2s"
          />
        );
      })}
    </HStack>
  );
}

function PulsingDot() {
  return (
    <Box
      boxSize="2"
      rounded="full"
      bg="red.solid"
      flexShrink={0}
      css={{
        animation: "aster-rec-pulse 1.4s ease-in-out infinite",
        "@keyframes aster-rec-pulse": {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.25 },
        },
      }}
    />
  );
}

const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Seconds of the current take; resets when a new recording starts. */
function useElapsed(running: boolean) {
  const [seconds, setSeconds] = useState(0);
  const startedRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    startedRef.current = Date.now();
    // Ticks faster than once a second so the counter drops back to 0:00
    // promptly when a new take starts, without a setState in the effect body.
    const id = setInterval(() => {
      setSeconds(Math.floor((Date.now() - (startedRef.current ?? Date.now())) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  return seconds;
}
