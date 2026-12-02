"use client";

// One shared preview player for the whole app: tapping any cover plays it here,
// so only one 30s preview sounds at a time and the now-playing bar can follow it.
import { useSyncExternalStore } from "react";
import { parsePlayback, PLAYBACK_KEY } from "@/lib/settings/rules";

export type Track = { id: string; title: string; artist: string; art_url: string | null; preview_url: string | null };
type State = { track: Track | null; playing: boolean; progress: number };

const idle: State = { track: null, playing: false, progress: 0 };
let state: State = idle;
let audio: HTMLAudioElement | null = null;
const subs = new Set<() => void>();
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; subs.forEach((f) => f()); };

function el() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "none";
  audio.volume = parsePlayback(localStorage.getItem(PLAYBACK_KEY)).volume; // Settings > Playback
  // One sound at a time: a native <audio controls> (feed memo, /hum recording) pauses this player, and the reverse.
  // Media events do not bubble, so listen in the capture phase. The shared Audio is not in the DOM, so it is skipped.
  document.addEventListener("play", (e) => { if (e.target instanceof HTMLAudioElement && e.target !== audio) audio?.pause(); }, true);
  audio.addEventListener("play", () => {
    document.querySelectorAll("audio").forEach((n) => { if (!n.paused) n.pause(); });
    set({ playing: true });
  });
  audio.addEventListener("pause", () => set({ playing: false }));
  audio.addEventListener("ended", () => set({ playing: false, progress: 0 }));
  audio.addEventListener("timeupdate", () => {
    const a = audio!;
    set({ progress: a.duration ? a.currentTime / a.duration : 0 });
  });
  return audio;
}

export function toggle(track: Track) {
  if (!track.preview_url) return;
  const a = el();
  a.volume = parsePlayback(localStorage.getItem(PLAYBACK_KEY)).volume;
  if (state.track?.id === track.id) {
    if (a.paused) a.play().catch(() => set({ playing: false }));
    else a.pause();
    return;
  }
  a.src = track.preview_url;
  set({ track, playing: true, progress: 0 });
  a.play().catch(() => set({ playing: false }));
}

export function usePlayer() {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => { subs.delete(f); }; },
    () => state,
    () => idle,
  );
}

