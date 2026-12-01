"use client";

import { useState } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { parseDay } from "@/lib/charts/trend";

type Song = { id: string; title: string; artist: string; album: string; art_url: string; preview_url: string };

export default function Search() {
  return (
    <Suspense>
      <SearchInner />
    </Suspense>
  );
}

function SearchInner() {
  const router = useRouter();
  const promptDay = parseDay(useSearchParams().get("prompt"));
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Song[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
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
      body: JSON.stringify({ song, note: notes[song.id], ...(promptDay ? { prompt_day: promptDay } : {}) }),
    });
    if (res.status === 401) return router.push("/login");
    if (!res.ok) return setMsg((await res.json()).error ?? "Post failed");
    router.push(promptDay ? "/prompt" : "/feed");
  }

  return (
    <div>
      <h1>Search</h1>
      {promptDay && <p className="muted">Answering today&apos;s prompt. Pick a song to post. <Link href="/prompt">See the prompt</Link></p>}
      <form onSubmit={search} className="row">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Song or artist" required />
        <button disabled={busy}>{busy ? "Searching..." : "Search"}</button>
      </form>
      {msg && <p className="error">{msg}</p>}
      {searched && !msg && results.length === 0 && <div className="empty">No results. Try another search.</div>}
      <ul className="list" style={{ marginTop: "1rem" }}>
        {results.map((s) => (
          <li key={s.id} className="item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.art_url} alt="" width={56} height={56} />
            <div>
              <div className="title">{s.title}</div>
              <div className="sub">{s.artist}</div>
            </div>
            <div className="extra">
              <audio controls preload="none" src={s.preview_url} />
              <input
                maxLength={280}
                placeholder="Note (optional)"
                value={notes[s.id] ?? ""}
                onChange={(e) => setNotes({ ...notes, [s.id]: e.target.value })}
              />
              <button onClick={() => post(s)}>Post Story</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
