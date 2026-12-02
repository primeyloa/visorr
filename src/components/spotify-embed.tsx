"use client";

import { useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { embedUrl, type Kind } from "@/lib/spotify/play";

// One embed at a time. Nothing is mounted until someone taps Play, so pages stay light.
type Now = { kind: Kind; id: string; label: string } | null;
let now: Now = null;
const subs = new Set<() => void>();
const set = (n: Now) => { now = n; subs.forEach((f) => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const playEmbed = (kind: Kind, id: string, label: string) => set({ kind, id, label });
export const useEmbed = () => useSyncExternalStore(sub, () => now, () => null);

export function EmbedDrawer() {
  const n = useEmbed();
  if (!n) return null;
  const tall = n.kind !== "track";
  return (
    <aside className="embed" role="region" aria-label="Spotify player">
      <header>
        <span className="embed-t">{n.label}</span>
        <button type="button" className="icon-btn" onClick={() => set(null)} aria-label="Close Spotify player"><X aria-hidden="true" size={18} /></button>
      </header>
      <iframe
        key={`${n.kind}${n.id}`}
        title={`Spotify player: ${n.label}`}
        src={embedUrl(n.kind, n.id)}
        width="100%"
        height={tall ? 232 : 80}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        style={{ border: 0, borderRadius: 12 }}
      />
      <p className="embed-note">Full tracks play when you are logged in to Spotify in this browser. Otherwise you hear a 30 second preview.</p>
    </aside>
  );
}
