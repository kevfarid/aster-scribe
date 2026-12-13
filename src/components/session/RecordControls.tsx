"use client";

import { Box, Button, Group, HStack, IconButton, Menu, Portal, Text } from "@chakra-ui/react";
import { AudioLines, ChevronDown, Pause, Play, Square, Upload } from "lucide-react";
import { formatDuration } from "@/lib/format";
import type { ScribeState } from "./useScribe";

/** Toolbar recording controls: start (or upload) when idle; pause, resume and finish while recording. */
export function RecordControls({ scribe, layout = "toolbar" }: { scribe: ScribeState; layout?: "toolbar" | "bar" }) {
  const { rec, active, busy, processing } = scribe;
  const bar = layout === "bar";
  const size = bar ? "lg" : "sm";

  if (active) {
    const recording = rec.state === "recording";
    return (
      <HStack gap="2" w={bar ? "full" : undefined}>
        <HStack gap="2" px="2" flex={bar ? "1" : undefined} textStyle={bar ? "md" : "sm"} fontVariantNumeric="tabular-nums" color={recording ? "red.fg" : "fg.muted"}>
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
          size={size}
          bg="bg.panel"
          onClick={recording ? rec.pause : rec.resume}
        >
          {recording ? <Pause /> : <Play />}
        </IconButton>
        <Button variant={bar ? "solid" : "outline"} colorPalette={bar ? "red" : undefined} size={size} bg={bar ? undefined : "bg.panel"} onClick={() => void scribe.stop()}>
          <Square fill="currentColor" /> End
        </Button>
      </HStack>
    );
  }

  return (
    <Group attached w={bar ? "full" : undefined}>
      <Button
        colorPalette="green"
        size={size}
        flex={bar ? "1" : undefined}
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
            size={size}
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
