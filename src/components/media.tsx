"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef } from "react";
import { big } from "./art";
import PlayInSpotify from "./play-in-spotify";
import { toggle, usePlayer, type Track } from "./player";

function Glyph({ on }: { on: boolean }) {
  return on ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
  );
}

/** A cover you can tap to hear. `size` picks how sharp a picture to ask for. */
export function Cover({ track, px = 600, rank, className = "" }: { track: Track; px?: number; rank?: number; className?: string }) {
  const p = usePlayer();
  const active = p.track?.id === track.id;
  const on = active && p.playing;
  const can = !!track.preview_url;
  return (
    <button
      type="button"
      className={`cover${active ? " active" : ""}${on ? " on" : ""} ${className}`}
      onClick={() => toggle(track)}
      disabled={!can}
      aria-label={`${on ? "Pause" : "Play"} ${track.title} by ${track.artist}`}
      style={{ ["--p" as string]: active ? p.progress : 0 }}
    >
      {track.art_url ? <img src={big(track.art_url, px)!} alt="" loading="lazy" /> : <span className="cover-empty" />}
      {rank !== undefined && <span className="rank">{rank}</span>}
      {can && <span className="play"><Glyph on={on} /></span>}
      {on && <span className="eq" aria-hidden="true"><i /><i /><i /></span>}
      {active && <span className="bar" aria-hidden="true" />}
    </button>
  );
}

/** Cover with title and artist under it, for rails and grids. */
export function Tile({ track, px, rank, children }: { track: Track; px?: number; rank?: number; children?: React.ReactNode }) {
  return (
    <figure className="tile">
      <Cover track={track} px={px} rank={rank} />
      <figcaption>
        <span className="t">{track.title}</span>
        <span className="a">{track.artist}</span>
        {track.title && track.artist && <PlayInSpotify title={track.title} artist={track.artist} />}
        {children}
      </figcaption>
    </figure>
  );
}

/** Horizontal, swipeable rail of covers with arrow buttons on desktop. */
export function Rail({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section className="rail-wrap" aria-label={label}>
      <header className="rail-head">
        <h2>{label}</h2>
        <div className="rail-btns">
          <button type="button" className="icon-btn" onClick={() => go(-1)} aria-label="Scroll back">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button type="button" className="icon-btn" onClick={() => go(1)} aria-label="Scroll forward">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      </header>
      <div className="rail" ref={ref} tabIndex={0}>{children}</div>
    </section>
  );
}

/** Glass bar pinned to the bottom while a preview is loaded. */
export function NowPlaying() {
  const p = usePlayer();
  if (!p.track) return null;
  const t = p.track;
  return (
    <div className="now glass" role="region" aria-label="Now playing">
      {t.art_url && <img src={big(t.art_url, 120)!} alt="" />}
      <div className="now-txt"><span className="t">{p.playing && <span className="eq" aria-hidden="true"><i /><i /><i /></span>}{t.title}</span><span className="a">{t.artist}</span></div>
      <button type="button" className="now-btn" onClick={() => toggle(t)} aria-label={p.playing ? "Pause" : "Play"}>
        <Glyph on={p.playing} />
      </button>
      <span className="now-prog" style={{ transform: `scaleX(${p.progress})` }} aria-hidden="true" />
    </div>
  );
}

/** Native share sheet on phones, copy link elsewhere. */
export function Share({ title }: { title: string }) {
  async function share(e: React.MouseEvent<HTMLButtonElement>) {
    const b = e.currentTarget;
    const url = location.href;
    if (navigator.share) { navigator.share({ title, url }).catch(() => {}); return; }
    await navigator.clipboard?.writeText(url);
    b.dataset.done = "1";
    setTimeout(() => delete b.dataset.done, 1600);
  }
  return <button type="button" className="btn share" onClick={share} aria-label="Share this monster"><span>Share</span><span>Link copied</span></button>;
}
