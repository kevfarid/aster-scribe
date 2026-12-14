"use client";

import { useEffect, useRef, useState } from "react";
import { toaster } from "@/components/ui/toaster";
import { getRecordingUrl } from "@/server/actions/sessions";

/** Only one recording plays at a time across the page. */
let nowPlaying: HTMLAudioElement | null = null;

/**
 * Lazy audio player for one stored recording: the signed URL is fetched on
 * first play or seek, so listing recordings never touches storage.
 */
export function useAudioPlayer(recordingId: string, knownDuration: number) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(knownDuration);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      audioRef.current = null;
    },
    [],
  );

  const ensure = async () => {
    if (audioRef.current) return audioRef.current;
    setLoading(true);
    const res = await getRecordingUrl(recordingId);
    setLoading(false);
    if (!res.ok || !res.data) {
      toaster.error({ title: "Could not load audio", description: res.ok ? undefined : res.error });
      return null;
    }
    const a = new Audio(res.data);
    a.preload = "auto";
    a.addEventListener("timeupdate", () => setCurrent(a.currentTime));
    a.addEventListener("play", () => {
      if (nowPlaying && nowPlaying !== a) nowPlaying.pause();
      nowPlaying = a;
      setPlaying(true);
    });
    a.addEventListener("pause", () => setPlaying(false));
    a.addEventListener("ended", () => setPlaying(false));
    // MediaRecorder webm often reports Infinity; keep the stored duration then.
    a.addEventListener("loadedmetadata", () => Number.isFinite(a.duration) && a.duration > 0 && setDuration(a.duration));
    a.addEventListener("error", () => {
      // Signed URLs expire; drop the element so the next play fetches a fresh one.
      if (audioRef.current === a) audioRef.current = null;
      setPlaying(false);
    });
    audioRef.current = a;
    return a;
  };

  const toggle = async () => {
    const a = await ensure();
    if (!a) return;
    if (a.paused) await a.play().catch(() => toaster.error({ title: "Could not play audio" }));
    else a.pause();
  };

  const seek = async (time: number, play = false) => {
    setCurrent(time);
    const a = await ensure();
    if (!a) return;
    a.currentTime = time;
    if (play && a.paused) await a.play().catch(() => undefined);
  };

  return { loading, playing, current, duration, toggle, seek };
}
