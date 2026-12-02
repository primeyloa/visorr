"use client";

import { useEffect, useRef, useState } from "react";
import { isSpotifyUrl, searchUrl } from "@/lib/spotify/play";

export function SpotifyMark({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="12" fill="currentColor" />
      <path d="M17.2 16.6a.75.75 0 0 1-1.03.25c-2.8-1.71-6.33-2.1-10.49-1.15a.75.75 0 1 1-.33-1.46c4.55-1.04 8.45-.59 11.6 1.33.35.22.46.68.25 1.03zm1.47-3.26a.94.94 0 0 1-1.29.31c-3.2-1.97-8.09-2.54-11.88-1.39a.94.94 0 1 1-.55-1.8c4.33-1.31 9.71-.68 13.4 1.59.44.27.58.85.32 1.29zm.13-3.4C14.95 7.65 8.6 7.44 4.93 8.56a1.12 1.12 0 1 1-.65-2.15c4.22-1.28 11.24-1.03 15.67 1.6a1.12 1.12 0 0 1-1.15 1.93z" fill="#000" />
    </svg>
  );
}

// Resolved links, shared by every button on the page.
const known = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

function resolve(title: string, artist: string): Promise<string | null> {
  const key = `${title}|${artist}`;
  if (known.has(key)) return Promise.resolve(known.get(key)!);
  let p = pending.get(key);
  if (!p) {
    p = fetch(`/api/spotify/resolve?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { url?: unknown } | null) => {
        if (d && isSpotifyUrl(d.url)) { known.set(key, d.url); return d.url; }
        return null;
      })
      .catch(() => null)
      .finally(() => pending.delete(key));
    pending.set(key, p);
  }
  return p;
}

/** Spotify mark that grows into "Play in Spotify" while in view for a moment, or on hover and focus. */
export default function PlayInSpotify({ title, artist }: { title: string; artist: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [, bump] = useState(0);
  const [peek, setPeek] = useState(false);
  const href = known.get(`${title}|${artist}`) ?? searchUrl(title, artist);

  // Expand once when the button scrolls into view, then settle back to the mark.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setPeek(true);
      t = setTimeout(() => setPeek(false), 2600);
      io.disconnect();
    }, { threshold: 0.9 });
    io.observe(el);
    return () => { io.disconnect(); if (t) clearTimeout(t); };
  }, []);

  // Look up the exact track as the person reaches for the button, so the click goes straight to it.
  const warm = () => { void resolve(title, artist).then((u) => { if (u) bump((n) => n + 1); }); };

  return (
    <a
      ref={ref}
      className={`spl${peek ? " peek" : ""}`}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Play ${title} by ${artist} in Spotify`}
      title="Play in Spotify"
      onPointerEnter={warm}
      onFocus={warm}
      onTouchStart={warm}
    >
      <SpotifyMark />
      <span className="spl-t">Play in Spotify</span>
    </a>
  );
}
