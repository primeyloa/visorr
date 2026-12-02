"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, ExternalLink, Play, Plus } from "lucide-react";
import { cleanQuery, postUrl, type Item, type Kind } from "@/lib/spotify/play";
import { playEmbed } from "@/components/spotify-embed";
import { SpotifyMark } from "@/components/play-in-spotify";

const TABS: { kind: Kind; label: string }[] = [
  { kind: "track", label: "Songs" },
  { kind: "album", label: "Albums" },
  { kind: "playlist", label: "Playlists" },
];

type Load = { state: "idle" | "busy" | "ok" | "err"; msg: string; items: Item[] };
const IDLE: Load = { state: "idle", msg: "", items: [] };

async function get(url: string): Promise<{ items: Item[] } | { error: string }> {
  try {
    const r = await fetch(url);
    const d = await r.json().catch(() => ({}));
    if (r.ok) return { items: d.items ?? [] };
    if (r.status === 409) return { error: "Spotify is not linked. Link it in Settings." };
    if (r.status === 429) return { error: "Too many searches. Wait a moment." };
    return { error: d.error ?? "Spotify did not answer. Try again." };
  } catch {
    return { error: "Could not reach Spotify. Try again." };
  }
}

function Row({ it, onOpen }: { it: Item; onOpen?: (it: Item) => void }) {
  const t = it.kind === "track";
  return (
    <li className="spr">
      {it.image ? <img src={it.image} alt="" loading="lazy" width={56} height={56} /> : <span className="spr-img" />}
      <div className="spr-txt">
        <strong>{it.name}</strong>
        <span className="muted">{it.artists}</span>
      </div>
      <div className="spr-acts">
        {onOpen && <button type="button" className="btn ghost sm" onClick={() => onOpen(it)}>View tracks</button>}
        <button type="button" className="btn ghost sm" onClick={() => playEmbed(it.kind, it.id, it.name)} aria-label={`Play ${it.name} here`}><Play aria-hidden="true" size={16} />Play</button>
        <a className="btn ghost sm" href={it.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${it.name} in Spotify`}><ExternalLink aria-hidden="true" size={16} />Open</a>
        {t && <Link className="btn ghost sm" href={postUrl(it.name, it.artists)} aria-label={`Post ${it.name}`}><Plus aria-hidden="true" size={16} />Post this song</Link>}
      </div>
    </li>
  );
}

export default function SpotifySearch() {
  const [kind, setKind] = useState<Kind>("track");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Load>(IDLE);
  const [detail, setDetail] = useState<{ item: Item; load: Load } | null>(null);
  const seq = useRef(0);

  async function run(k: Kind, text: string) {
    const clean = cleanQuery(text);
    if (!clean) { setRes(IDLE); return; }
    const me = ++seq.current;
    setDetail(null);
    setRes({ state: "busy", msg: "", items: [] });
    const r = await get(`/api/spotify/search?type=${k}&q=${encodeURIComponent(clean)}`);
    if (me !== seq.current) return;
    setRes("error" in r ? { state: "err", msg: r.error, items: [] } : { state: "ok", msg: "", items: r.items });
  }

  async function open(item: Item) {
    if (item.kind === "track") return;
    setDetail({ item, load: { state: "busy", msg: "", items: [] } });
    const r = await get(`/api/spotify/tracks?type=${item.kind}&id=${item.id}`);
    setDetail((d) => (d?.item.id === item.id ? { item, load: "error" in r ? { state: "err", msg: r.error, items: [] } : { state: "ok", msg: "", items: r.items } } : d));
  }

  return (
    <div className="spx">
      <form className="row search-bar" onSubmit={(e) => { e.preventDefault(); void run(kind, q); }} role="search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Song, album or playlist" maxLength={100} aria-label="Search Spotify" required />
        <button disabled={res.state === "busy"}>{res.state === "busy" ? "Searching..." : "Search"}</button>
      </form>

      <div className="tabs" role="tablist" aria-label="Result type">
        {TABS.map((t) => (
          <button key={t.kind} type="button" role="tab" id={`sp-tab-${t.kind}`} aria-selected={kind === t.kind} aria-controls="sp-panel" className={`tab${kind === t.kind ? " on" : ""}`}
            onClick={() => { setKind(t.kind); void run(t.kind, q); }}>{t.label}</button>
        ))}
      </div>

      <div id="sp-panel" role="tabpanel" aria-labelledby={`sp-tab-${kind}`} aria-live="polite">
        {detail ? (
          <section>
            <button type="button" className="btn ghost sm" onClick={() => setDetail(null)}><ArrowLeft aria-hidden="true" size={16} />Back to results</button>
            <h2 className="spx-h">{detail.item.name}</h2>
            <p className="muted">{detail.item.artists}</p>
            <p>
              <button type="button" className="btn sm" onClick={() => playEmbed(detail.item.kind, detail.item.id, detail.item.name)}><Play aria-hidden="true" size={16} />Play all</button>{" "}
              <a className="btn ghost sm" href={detail.item.url} target="_blank" rel="noopener noreferrer"><SpotifyMark size={16} />Open in Spotify</a>
            </p>
            {detail.load.state === "busy" && <p className="muted">Loading tracks...</p>}
            {detail.load.state === "err" && <p className="error">{detail.load.msg} You can still use Play all or Open in Spotify.</p>}
            {detail.load.state === "ok" && detail.load.items.length === 0 && <p className="muted">No tracks to show.</p>}
            <ul className="spl-list">{detail.load.items.map((it) => <Row key={it.id} it={it} />)}</ul>
          </section>
        ) : (
          <>
            {res.state === "busy" && <p className="muted">Searching...</p>}
            {res.state === "err" && <p className="error">{res.msg}</p>}
            {res.state === "ok" && res.items.length === 0 && <div className="empty"><p>Nothing found. Try another search.</p></div>}
            {res.state === "idle" && <p className="muted">Type something and press Search.</p>}
            <ul className="spl-list">{res.items.map((it) => <Row key={it.id} it={it} onOpen={it.kind === "track" ? undefined : open} />)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
