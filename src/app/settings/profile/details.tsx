"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COLORS, GENRES } from "@/lib/profile/constants";
import EmojiInput from "@/components/emoji-input";

/** Colour, favourite genres (up to 5) and bio. The username is sent unchanged, so this never counts as a rename. */
export default function Details({ username, color, genres, bio }: { username: string; color: string; genres: string[]; bio: string }) {
  const router = useRouter();
  const [c, setC] = useState(color);
  const [g, setG] = useState<string[]>(genres);
  const [b, setB] = useState(bio);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pick = (x: string) => setG((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : cur.length < 5 ? [...cur, x] : cur));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, color: c, fav_genres: g, bio: b }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      setMsg("Saved.");
      router.refresh();
    } else setMsg((await res?.json().catch(() => ({})))?.error ?? "Could not save");
  }

  return (
    <form onSubmit={save} className="stack">
      <h2>Look and bio</h2>
      <p className="muted">Colour</p>
      <div className="row">
        {COLORS.map((x) => (
          <button key={x} type="button" aria-label={`Colour ${x}`} aria-pressed={c === x} onClick={() => setC(x)}
            style={{ background: x, width: 44, height: 44, minHeight: 44, padding: 0, outline: c === x ? "3px solid var(--ink)" : "none" }} />
        ))}
      </div>
      <p className="muted">Favourite genres (up to 5)</p>
      <div className="row">
        {GENRES.map((x) => (
          <button key={x} type="button" className={g.includes(x) ? "btn" : "btn ghost"} aria-pressed={g.includes(x)} onClick={() => pick(x)}>{x}</button>
        ))}
      </div>
      <label htmlFor="bio">Bio ({b.length}/160)</label>
      <EmojiInput multiline id="bio" value={b} maxLength={160} rows={3} onValue={setB} />
      <button disabled={busy}>{busy ? "Saving..." : "Save"}</button>
      {msg && <p className="muted" role="status">{msg}</p>}
    </form>
  );
}
