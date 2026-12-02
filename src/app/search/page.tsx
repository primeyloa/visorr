"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { parseDay } from "@/lib/charts/trend";
import { Rail, Tile } from "@/components/media";
import RoomPicker from "@/components/room-picker";
import { cleanRoomSlug } from "@/lib/rooms/rules";
import EmojiInput from "@/components/emoji-input";
import { ReasonChip, RelinkNote } from "@/components/picks";

type Song = { id: string; title: string; artist: string; album: string; art_url: string; preview_url: string; sources?: string[]; reason?: { kind: string; label: string } };

type Suggest = { picks: Song[]; because: { artist: string; songs: Song[] } | null; personal: boolean; spotify?: "linked" | "available"; relink?: boolean };

export default function Search() {
  return (
    <Suspense>
      <SearchInner />
    </Suspense>
  );
}

function SearchInner() {
  const router = useRouter();
  const params = useSearchParams();
  const promptDay = parseDay(params.get("prompt"));
  const [room, setRoom] = useState(cleanRoomSlug(params.get("room")) ?? "");
  const [q, setQ] = useState((params.get("q") ?? "").slice(0, 100));
  const [results, setResults] = useState<Song[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [sug, setSug] = useState<Suggest | null>(null);

  // Suggestions are a bonus: any failure just shows nothing.
  // /search?q=... (from "Post this song" on /spotify) runs that search once.
  useEffect(() => {
    const first = (params.get("q") ?? "").trim().slice(0, 100);
    if (first) void search(undefined, first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetch("/api/suggest").then((r) => r.json()).then(setSug).catch(() => {});
  }, []);

  function choose(song: Song) {
    setResults([song]);
    setQ(`${song.title} ${song.artist}`);
    setSearched(true);
    setMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function search(e?: React.FormEvent, text = q) {
    e?.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(text)}`);
      const data = await res.json();
      setResults(data.results ?? []);
      if (!res.ok) setMsg("Search failed. Please try again.");
    } catch {
      setResults([]);
      setMsg("Search failed. Please try again.");
    }
    setBusy(false);
    setSearched(true);
  }

  async function post(song: Song) {
    const res = await fetch("/api/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ song, note: notes[song.id], ...(promptDay ? { prompt_day: promptDay } : {}), ...(room ? { room_slug: room } : {}) }),
    });
    if (res.status === 401) return router.push("/login");
    if (!res.ok) return setMsg((await res.json()).error ?? "Post failed");
    router.push(room ? `/rooms/${room}` : promptDay ? "/prompt" : "/feed");
  }

  return (
    <div>
      <header className="page-head"><h1>Search</h1><p className="muted">Find a song, hear it, post it.</p></header>
      {promptDay && <p className="muted">Answering today&apos;s prompt. Pick a song to post. <Link href="/prompt">See the prompt</Link></p>}
      <form onSubmit={search} className="row search-bar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Song or artist" required aria-label="Song or artist" />
        <button disabled={busy}>{busy ? "Searching..." : "Search"}</button>
      </form>
      <RoomPicker value={room} onChange={setRoom} />
      {msg && <p className="error">{msg}</p>}
      {searched && !msg && results.length === 0 && <div className="empty"><p>No results. Try another search.</p></div>}
      {!searched && sug && sug.picks.length > 0 && (
        <Rail label={sug.personal ? "Picked for you" : "Popular right now"}>
          {sug.picks.map((s) => (
            <Tile key={s.id} track={s}><ReasonChip reason={s.reason} /><button type="button" onClick={() => choose(s)}>Pick</button></Tile>
          ))}
        </Rail>
      )}
      <p className="muted"><Link href="/spotify">Search Spotify instead</Link></p>
      {!searched && sug?.spotify === "available" && (
        <p className="muted"><a href="/settings/spotify">Link Spotify</a> to tune these picks to your listening.</p>
      )}
      {!searched && sug?.relink && <RelinkNote />}
      {!searched && sug?.because && (
        <Rail label={`Because you posted ${sug.because.artist}`}>
          {sug.because.songs.map((s) => (
            <Tile key={s.id} track={s}><ReasonChip reason={s.reason} /><button type="button" onClick={() => choose(s)}>Pick</button></Tile>
          ))}
        </Rail>
      )}
      <ul className="posts">
        {results.map((s) => (
          <li key={s.id}>
            <Tile track={s}>
              {s.sources && <span className="meta source-tag">{s.sources.join(" + ")}</span>}
              <div className="post-it">
                <EmojiInput
                  maxLength={280}
                  placeholder="Add a note (optional)"
                  aria-label={`Note for ${s.title}`}
                  value={notes[s.id] ?? ""}
                  onValue={(v) => setNotes({ ...notes, [s.id]: v })}
                />
                <button onClick={() => post(s)}>Post story</button>
              </div>
            </Tile>
          </li>
        ))}
      </ul>
    </div>
  );
}
