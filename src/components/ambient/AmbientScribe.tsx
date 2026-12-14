"use client";

import { Alert, Badge, Box, Button, Container, HStack, Input, InputGroup, Spinner, Stack, Text } from "@chakra-ui/react";
import type { CortiAmbient, ErrorEventDetail, RecordingStateChangedEventDetail, TranscriptEventDetail } from "@corti/ambient-web";
import { Check, FileText, LayoutTemplate, Search, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { ProgressBar, TextSkeleton } from "@/components/common/Pending";
import { Surface } from "@/components/ui/surface";
import { Tooltip } from "@/components/ui/tooltip";
import { toaster } from "@/components/ui/toaster";
import type { CortiTemplate } from "@/server/services/corti";

/** One line of the live transcript, as emitted by Corti. */
interface Segment {
  key: string;
  start: number;
  speakerId: number;
  text: string;
}

interface Note {
  sections: { sectionId: string; heading: string }[];
  stringDocument: Record<string, string>;
}

const segmentKey = (channel: number, start: number) => `${channel}:${start.toFixed(2)}`;

export function AmbientScribe({
  templates,
  defaultTemplateId,
}: {
  templates: CortiTemplate[];
  defaultTemplateId?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<string | null>(null);
  /** Set once audio has actually been captured, so we only generate a real note. */
  const recordedRef = useRef(false);

  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [recordingState, setRecordingState] = useState<string>("stopped");
  const [processing, setProcessing] = useState(false);
  const [finals, setFinals] = useState<Segment[]>([]);
  const [interim, setInterim] = useState<Segment[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [generating, setGenerating] = useState(false);

  const [templateId, setTemplateId] = useState(defaultTemplateId ?? templates[0]?.id ?? "");
  const [query, setQuery] = useState("");
  /** The recording listener is bound once, so it reads the choice from a ref. */
  const templateRef = useRef(templateId);

  const template = templates.find((t) => t.id === templateId);

  /** Several Corti templates share a name, so disambiguate those with a short id. */
  const labelled = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of templates) counts.set(t.name, (counts.get(t.name) ?? 0) + 1);
    return templates.map((t) => ({
      ...t,
      label: (counts.get(t.name) ?? 0) > 1 ? `${t.name} · ${t.id.slice(0, 4)}` : t.name,
    }));
  }, [templates]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? labelled.filter((t) => t.label.toLowerCase().includes(q)) : labelled;
  }, [labelled, query]);

  const generate = useCallback(async () => {
    const interactionId = interactionRef.current;
    const chosen = templateRef.current;
    if (!interactionId) return;
    if (!chosen) {
      toaster.error({ title: "Pick a template", description: "Choose the note template before generating." });
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/corti/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interactionId, templateId: chosen }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not generate the note");
      setNote(json as Note);
    } catch (err) {
      toaster.error({ title: "Note generation failed", description: (err as Error).message });
    } finally {
      setGenerating(false);
    }
  }, []);

  const chooseTemplate = (id: string) => {
    setTemplateId(id);
    templateRef.current = id;
  };

  // `generate` has no dependencies, so this mount effect runs exactly once.
  useEffect(() => {
    let cancelled = false;
    let element: CortiAmbient | null = null;

    const mount = async () => {
      try {
        // The bundle registers custom elements, so it must only load in the browser.
        await import("@corti/ambient-web");

        const res = await fetch("/api/corti/interactions", { method: "POST" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? "Could not start a Corti interaction");
        if (cancelled) return;
        interactionRef.current = json.interactionId as string;

        element = document.createElement("corti-ambient");
        element.interactionId = json.interactionId as string;
        element.settingsEnabled = ["device"];
        element.authConfig = {
          refreshAccessToken: async () => {
            const tokenRes = await fetch("/api/corti/token", { method: "POST" });
            const token = await tokenRes.json().catch(() => ({}));
            if (!tokenRes.ok) throw new Error(token.error ?? "Could not obtain a Corti token");
            return { accessToken: token.accessToken as string, expiresIn: token.expiresIn as number };
          },
        };

        element.addEventListener("ready", () => {
          // Surgical consultation in US English, with facts extraction so the
          // note can be generated from the interaction alone.
          element!.ambientConfig = {
            transcription: {
              primaryLanguage: "en",
              diarize: true,
              participants: [{ channel: 0, role: "doctor and patient" }],
            },
            mode: { type: "facts", outputLocale: "en" },
          };
        });

        element.addEventListener("transcript", (event) => {
          const { data } = (event as CustomEvent<TranscriptEventDetail>).detail;
          if (!Array.isArray(data)) return;

          const incoming = data.map((s) => ({
            key: segmentKey(s.participant?.channel ?? 0, s.time.start),
            start: s.time.start,
            speakerId: s.speakerId,
            text: s.transcript,
            final: s.final,
          }));

          const done = incoming.filter((s) => s.final);
          if (done.length) {
            setFinals((prev) => {
              const byKey = new Map(prev.map((s) => [s.key, s]));
              for (const s of done) byKey.set(s.key, s);
              return [...byKey.values()].sort((a, b) => a.start - b.start);
            });
          }
          setInterim(incoming.filter((s) => !s.final).sort((a, b) => a.start - b.start));
        });

        element.addEventListener("recording-state-changed", (event) => {
          const detail = (event as CustomEvent<RecordingStateChangedEventDetail>).detail;
          setRecordingState(detail.state);
          setProcessing(!!detail.processing);
          if (detail.state === "recording") recordedRef.current = true;
          // The interaction only holds the full transcript and facts once the
          // server has finished processing: that is when the note can be made.
          if (detail.state === "stopped" && detail.processing === false && recordedRef.current) {
            recordedRef.current = false;
            setInterim([]);
            void generate();
          }
        });

        element.addEventListener("error", (event) => {
          // The DOM types `error` as ErrorEvent; Corti dispatches a CustomEvent.
          const detail = (event as unknown as CustomEvent<ErrorEventDetail>).detail;
          toaster.error({ title: "Corti error", description: detail?.message ?? "Unknown error" });
        });

        hostRef.current?.replaceChildren(element);
        setBooting(false);
      } catch (err) {
        if (!cancelled) {
          setBootError((err as Error).message);
          setBooting(false);
        }
      }
    };

    void mount();

    return () => {
      cancelled = true;
      element?.remove();
    };
  }, [generate]);

  const lines = [...finals, ...interim];
  const waiting = processing || generating;
  const busy = recordingState !== "stopped" || waiting;
  /** The note is generated automatically on stop; this allows a retry or another template. */
  const canGenerate = finals.length > 0 && !!templateId && !busy;

  return (
    <Container maxW="4xl" py={{ base: "6", md: "10" }}>
      <PageHeader
        title="Ambient scribe"
        description="Records the surgical consultation with Corti, transcribes it live and writes the note from the template you pick."
      />

      {bootError && (
        <Alert.Root status="error" mb="6">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Could not start the ambient session</Alert.Title>
            <Alert.Description>{bootError}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      )}

      <Stack gap="6">
        <Surface p={{ base: "4", md: "5" }}>
          <HStack justify="space-between" gap="4" wrap="wrap">
            <HStack gap="3" minH="10">
              {/* Always mounted: the effect needs this ref to insert <corti-ambient>. */}
              <Box ref={hostRef} display={booting ? "none" : "contents"} />
              {booting && (
                <>
                  <Spinner size="sm" color="brand.fg" />
                  <Text color="fg.muted" textStyle="sm">
                    Preparing the microphone…
                  </Text>
                </>
              )}
            </HStack>
            <HStack gap="2">
              {recordingState !== "stopped" && (
                <Badge colorPalette="red" variant="subtle">
                  {recordingState === "recording" ? "Recording" : recordingState}
                </Badge>
              )}
              {processing && (
                <Badge colorPalette="gray" variant="subtle">
                  <Spinner size="xs" /> Processing audio
                </Badge>
              )}
            </HStack>
          </HStack>
        </Surface>

        <Surface p={{ base: "4", md: "5" }}>
          <HStack justify="space-between" gap="3" mb="3" wrap="wrap">
            <HStack gap="2">
              <LayoutTemplate size={16} />
              <Text textStyle="sm" fontWeight="semibold">
                Note template
              </Text>
              <Text textStyle="xs" color="fg.muted">
                {templates.length} from Corti
              </Text>
            </HStack>
            {templates.length > 6 && (
              <InputGroup startElement={<Search size={14} />} maxW="64">
                <Input
                  size="sm"
                  placeholder="Search templates"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  disabled={busy}
                />
              </InputGroup>
            )}
          </HStack>

          {templates.length === 0 ? (
            <Text color="fg.muted" textStyle="sm">
              No English templates in this tenant. Create one in Corti Console (Templates → Build a template).
            </Text>
          ) : (
            <Stack gap="1.5" role="radiogroup" aria-label="Note template" maxH="72" overflowY="auto" pe="1">
              {visible.map((t) => {
                const selected = t.id === templateId;
                return (
                  <HStack
                    key={t.id}
                    as="button"
                    role="radio"
                    aria-checked={selected}
                    aria-disabled={busy}
                    onClick={() => !busy && chooseTemplate(t.id)}
                    gap="3"
                    px="3"
                    py="2.5"
                    w="full"
                    textAlign="start"
                    rounded="xl"
                    borderWidth="1px"
                    borderColor={selected ? "brand.solid" : "border.muted"}
                    bg={selected ? "brand.subtle" : "bg.panel"}
                    cursor={busy ? "not-allowed" : "pointer"}
                    opacity={busy && !selected ? 0.6 : 1}
                    transition="all 0.15s"
                    _hover={busy ? undefined : { borderColor: selected ? "brand.solid" : "border.emphasized" }}
                    focusVisibleRing="outside"
                    flexShrink={0}
                  >
                    <Stack gap="0" flex="1" minW="0">
                      <Text textStyle="sm" fontWeight="medium" truncate>
                        {t.label}
                      </Text>
                      {t.description && (
                        <Text textStyle="xs" color="fg.muted" truncate>
                          {t.description}
                        </Text>
                      )}
                    </Stack>
                    <Box
                      boxSize="5"
                      rounded="full"
                      flexShrink={0}
                      display="grid"
                      placeItems="center"
                      borderWidth={selected ? "0" : "1.5px"}
                      borderColor="border.emphasized"
                      bg={selected ? "brand.solid" : undefined}
                      color="brand.contrast"
                    >
                      {selected && <Check size={12} strokeWidth={3} />}
                    </Box>
                  </HStack>
                );
              })}
              {visible.length === 0 && (
                <Text color="fg.muted" textStyle="sm" py="2">
                  No template matches that search.
                </Text>
              )}
            </Stack>
          )}
        </Surface>

        <Surface p={{ base: "4", md: "5" }} position="relative" overflow="hidden">
          <ProgressBar active={recordingState === "recording"} />
          <HStack justify="space-between" gap="3" mb="3" wrap="wrap">
            <Text textStyle="sm" fontWeight="semibold">
              Live transcript
            </Text>
            <Tooltip
              content={
                canGenerate
                  ? `Write the note with “${template?.name ?? "this template"}”`
                  : busy
                    ? "Wait for the recording to finish processing"
                    : "Record the consultation first"
              }
            >
              <Button size="sm" onClick={() => void generate()} disabled={!canGenerate} loading={generating}>
                <Sparkles size={16} /> {note ? "Regenerate note" : "Generate note"}
              </Button>
            </Tooltip>
          </HStack>
          {lines.length === 0 ? (
            <Text color="fg.muted" textStyle="sm">
              Press record and start the consultation. Speech appears here as it is transcribed.
            </Text>
          ) : (
            <Stack gap="2.5">
              {lines.map((line) => (
                <HStack key={line.key} align="start" gap="3">
                  <Text textStyle="xs" color="fg.muted" minW="16" pt="0.5" fontVariantNumeric="tabular-nums">
                    {line.speakerId >= 0 ? `Speaker ${line.speakerId + 1}` : "Speech"}
                  </Text>
                  <Text textStyle="sm" opacity={finals.some((f) => f.key === line.key) ? 1 : 0.55}>
                    {line.text}
                  </Text>
                </HStack>
              ))}
            </Stack>
          )}
        </Surface>

        {(waiting || note) && (
          <Surface p={{ base: "4", md: "5" }} position="relative" overflow="hidden">
            <ProgressBar active={waiting} />
            <HStack gap="2" mb="4">
              <FileText size={16} />
              <Text textStyle="sm" fontWeight="semibold">
                Clinical note
              </Text>
              {template && (
                <Text textStyle="xs" color="fg.muted" truncate>
                  {template.name}
                </Text>
              )}
              {generating && <Spinner size="xs" color="brand.fg" />}
            </HStack>
            {note ? (
              <Stack gap="5">
                {note.sections.map((section) => (
                  <Stack key={section.sectionId} gap="1.5">
                    <Text textStyle="sm" fontWeight="semibold" color="fg">
                      {section.heading}
                    </Text>
                    <Text textStyle="sm" color="fg.muted" whiteSpace="pre-wrap">
                      {note.stringDocument[section.sectionId]?.trim() || "—"}
                    </Text>
                  </Stack>
                ))}
              </Stack>
            ) : (
              <Stack gap="3">
                <Text color="fg.muted" textStyle="sm">
                  {generating ? "Writing the note from your template…" : "Finishing the recording…"}
                </Text>
                <TextSkeleton lines={6} />
              </Stack>
            )}
          </Surface>
        )}
      </Stack>
    </Container>
  );
}
