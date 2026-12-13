"use client";

import { Box, Button, Group, HStack, IconButton, Menu, Portal, Text } from "@chakra-ui/react";
import { AudioLines, ChevronDown, Pause, Play, Square, Upload } from "lucide-react";
import { formatDuration } from "@/lib/format";
import type { ScribeState } from "./useScribe";

/** Toolbar recording controls: start (or upload) when idle; pause, resume and finish while recording. */
export function RecordControls({ scribe }: { scribe: ScribeState }) {
  const { rec, active, busy, processing } = scribe;

  if (active) {
    const recording = rec.state === "recording";
    return (
      <HStack gap="2">
        <HStack gap="2" px="2" textStyle="sm" fontVariantNumeric="tabular-nums" color={recording ? "red.fg" : "fg.muted"}>
          <Box
            boxSize="2"
            rounded="full"
            bg={recording ? "red.solid" : "fg.subtle"}
            animation={recording ? "pulse 1.4s ease-in-out infinite" : undefined}
          />
          <Text fontWeight="medium">{formatDuration(rec.elapsed)}</Text>
        </HStack>
        <IconButton
          aria-label={recording ? "Pause recording" : "Resume recording"}
          variant="outline"
          size="sm"
          bg="bg.panel"
          onClick={recording ? rec.pause : rec.resume}
        >
          {recording ? <Pause /> : <Play />}
        </IconButton>
        <Button variant="outline" size="sm" bg="bg.panel" onClick={() => void scribe.stop()}>
          <Square fill="currentColor" /> End
        </Button>
      </HStack>
    );
  }

  return (
    <Group attached>
      <Button
        colorPalette="green"
        size="sm"
        onClick={scribe.start}
        loading={busy}
        loadingText={processing === "uploading" ? "Uploading" : "Transcribing"}
      >
        <AudioLines /> Transcribe
      </Button>
      <Menu.Root positioning={{ placement: "bottom-end" }}>
        <Menu.Trigger asChild>
          <IconButton
            aria-label="More recording options"
            colorPalette="green"
            size="sm"
            disabled={busy}
            borderStartWidth="1px"
            borderStartColor="green.emphasized/50"
          >
            <ChevronDown />
          </IconButton>
        </Menu.Trigger>
        <Portal>
          <Menu.Positioner>
            <Menu.Content>
              <Menu.Item value="upload" onClick={scribe.upload}>
                <Upload size={14} /> Upload an audio file
              </Menu.Item>
            </Menu.Content>
          </Menu.Positioner>
        </Portal>
      </Menu.Root>
    </Group>
  );
}
