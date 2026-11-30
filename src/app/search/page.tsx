"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Song = { id: string; title: string; artist: string; album: string; art_url: string; preview_url: string };

export default function Search() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Song[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setMsg("Searching...");
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    setResults(data.results ?? []);
    setMsg(res.ok ? "" : "Search failed");
  }

  async function post(song: Song) {
    const res = await fetch("/api/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ song, note: notes[song.id] }),
    });
    if (res.status === 401) return router.push("/login");
    if (!res.ok) return setMsg((await res.json()).error ?? "Post failed");
    router.push("/feed");
  }

  return (
    <div>
      <h1>Search</h1>
      <form onSubmit={search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Song or artist" required />
        <button>Search</button>
      </form>
      <p>{msg}</p>
      <ul>
        {results.map((s) => (
          <li key={s.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.art_url} alt="" width={56} height={56} />
            <span>{s.title} - {s.artist}</span>
            <audio controls preload="none" src={s.preview_url} />
            <input
              maxLength={280}
              placeholder="Note (optional)"
              value={notes[s.id] ?? ""}
              onChange={(e) => setNotes({ ...notes, [s.id]: e.target.value })}
            />
            <button onClick={() => post(s)}>Post Story</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
