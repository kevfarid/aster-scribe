"use client";

import { useRef, useState } from "react";
import { toaster } from "@/components/ui/toaster";
import { useRecorder } from "@/hooks/useRecorder";
import type { Recording, Session, Transcript } from "@/lib/types";
import { uploadRecording } from "@/lib/upload";
import { recordConsent, registerRecording } from "@/server/actions/sessions";

export type ProcessingStage = "uploading" | "transcribing" | null;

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

/**
 * Recording pipeline for one session: consent gate, microphone capture or file
 * upload, private storage upload, then transcription.
 */
export function useScribe({
  userId,
  session,
  onSessionChange,
  onRecordingsChange,
  onTranscriptsChange,
  onTranscriptReady,
  onCaptureStart,
  fileInputRef: fileRef,
}: {
  userId: string;
  session: Session;
  onSessionChange: React.Dispatch<React.SetStateAction<Session>>;
  onRecordingsChange: React.Dispatch<React.SetStateAction<Recording[]>>;
  onTranscriptsChange: React.Dispatch<React.SetStateAction<Transcript[]>>;
  onTranscriptReady?: () => void;
  /** Called when the clinician starts recording or picks a file (before consent). */
  onCaptureStart?: () => void;
  /** Hidden file input the caller renders for "Upload audio". */
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const rec = useRecorder();
  const [processing, setProcessing] = useState<ProcessingStage>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const pendingUploadRef = useRef(false);

  const hasConsent = !!session.consent_obtained_at;
  const active = rec.state !== "idle";
  const busy = processing !== null;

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
      onTranscriptReady?.();
      toaster.success({ title: "Transcript ready", description: `${transcript.segments.length} segments` });
    } catch (e) {
      const message = (e as Error).message;
      onRecordingsChange((rs) => rs.map((r) => (r.id === recording.id ? { ...r, status: "failed", error: message } : r)));
      toaster.error({ title: "Transcription failed", description: `${message} The audio is saved — retry it from Recordings.` });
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

  const begin = async () => {
    try {
      await rec.start();
    } catch (e) {
      toaster.error({ title: "Microphone unavailable", description: (e as Error).message });
    }
  };

  const start = () => {
    onCaptureStart?.();
    if (hasConsent) return void begin();
    pendingUploadRef.current = false;
    setConsentOpen(true);
  };

  const upload = () => {
    onCaptureStart?.();
    if (hasConsent) return fileRef.current?.click();
    pendingUploadRef.current = true;
    setConsentOpen(true);
  };

  const confirmConsent = async (method: "verbal" | "written") => {
    const res = await recordConsent(session.id, method);
    if (!res.ok) {
      toaster.error({ title: "Could not save consent", description: res.error });
      return;
    }
    onSessionChange((s) => ({ ...s, consent_obtained_at: res.data ?? new Date().toISOString(), consent_method: method }));
    setConsentOpen(false);
    if (pendingUploadRef.current) fileRef.current?.click();
    else await begin();
  };

  const stop = async () => {
    const out = await rec.stop();
    if (!out || out.blob.size === 0) return;
    await handleAudio(out);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("audio/") && !file.type.startsWith("video/")) {
      toaster.error({ title: "Unsupported file", description: "Choose an audio file (webm, mp3, m4a, wav)." });
      return;
    }
    const durationSeconds = await new Promise<number>((resolve) => {
      const a = new Audio(URL.createObjectURL(file));
      a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : 0);
      a.onerror = () => resolve(0);
    });
    await handleAudio({ blob: file, mimeType: file.type, durationSeconds });
  };

  return {
    rec,
    processing,
    active,
    busy,
    hasConsent,
    start,
    upload,
    stop,
    retry: transcribe,
    consent: { open: consentOpen, onOpenChange: setConsentOpen, onConfirm: confirmConsent },
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      void onFile(e.target.files?.[0]);
      e.target.value = "";
    },
  };
}

export type ScribeState = ReturnType<typeof useScribe>;
