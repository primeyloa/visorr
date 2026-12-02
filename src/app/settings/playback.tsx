"use client";

import { useState, useSyncExternalStore } from "react";
import { DEFAULT_PLAYBACK, parsePlayback, PLAYBACK_KEY, type Playback } from "@/lib/settings/rules";

/** Playback choices live in this browser only (localStorage). The shared player reads them. */
export default function PlaybackSettings() {
  // Read after hydration (server snapshot is null) so the page never mismatches.
  const stored = useSyncExternalStore(() => () => {}, () => localStorage.getItem(PLAYBACK_KEY) ?? "", () => null);
  const [edit, setP] = useState<Playback | null>(null);
  const p = edit ?? (stored === null ? DEFAULT_PLAYBACK : parsePlayback(stored));

  function save(next: Playback) {
    setP(next);
    try { localStorage.setItem(PLAYBACK_KEY, JSON.stringify(next)); } catch { /* storage blocked: the choice lasts until reload */ }
  }

  return (
    <div className="set-list">
      <label className="set-row">
        <span className="set-txt">Play a preview when I open a song page <span className="muted">(this browser only)</span></span>
        <input type="checkbox" role="switch" className="sw" checked={p.autoplay} onChange={() => save({ ...p, autoplay: !p.autoplay })} />
      </label>
      <label htmlFor="vol" className="set-txt">Default volume: {Math.round(p.volume * 100)}%</label>
      <input id="vol" type="range" min={0} max={100} value={Math.round(p.volume * 100)} onChange={(e) => save({ ...p, volume: Number(e.target.value) / 100 })} />
    </div>
  );
}
