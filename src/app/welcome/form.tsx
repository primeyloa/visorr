"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { COLORS, GENRES, USERNAME_RE } from "@/lib/profile/constants";

type Check = "idle" | "checking" | "free" | "taken" | "bad";

export default function WelcomeForm() {
  const [name, setName] = useState("");
  const [remote, setRemote] = useState<{ n: string; ok: boolean } | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [genres, setGenres] = useState<string[]>([]);
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const n = name.trim().toLowerCase();
  const local: Check = !n ? "idle" : !USERNAME_RE.test(n) ? "bad" : "checking";
  const check: Check = local !== "checking" ? local : remote?.n === n ? (remote.ok ? "free" : "taken") : "checking";

  useEffect(() => {
    if (!USERNAME_RE.test(n)) return;
    let stale = false;
    const t = setTimeout(async () => {
      const { data, error } = await createClient().rpc("username_available", { p_username: n });
      if (!stale && !error) setRemote({ n, ok: !!data });
    }, 350);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [n]);

  function toggle(g: string) {
    setGenres((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : cur.length < 3 ? [...cur, g] : cur));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: name, color, fav_genres: genres }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok) {
      router.push(`/u/${j.username}`);
      router.refresh();
      return;
    }
    setBusy(false);
    if (res.status === 409) setRemote({ n, ok: false });
    setMsg(j.error ?? "Could not save");
  }

  const hint =
    check === "bad" ? "Use 3 to 20 letters, numbers or _" :
    check === "taken" ? "That name is taken" :
    check === "free" ? "Free" :
    check === "checking" ? "Checking..." : "";
  const ready = check === "free" && genres.length === 3 && !busy;

  return (
    <form onSubmit={submit} className="stack welcome">
      <h1>Welcome to Visorr</h1>
      <label htmlFor="username">Pick your username</label>
      <input id="username" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoCapitalize="none" maxLength={20} placeholder="nova_92" />
      <p className={check === "taken" || check === "bad" ? "error-text" : "muted"} aria-live="polite">{hint}</p>

      <p>Pick your colour</p>
      <div className="swatches" role="radiogroup" aria-label="Colour">
        {COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c}
            className={`swatch${color === c ? " on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} />
        ))}
      </div>

      <p>Pick 3 genres you love ({genres.length}/3)</p>
      <div className="chips">
        {GENRES.map((g) => (
          <button key={g} type="button" aria-pressed={genres.includes(g)} className={`chip pick${genres.includes(g) ? " on" : ""}`} onClick={() => toggle(g)}>{g}</button>
        ))}
      </div>

      <button disabled={!ready}>{busy ? "Saving..." : "Start"}</button>
      {msg && <p className="error-text">{msg}</p>}
    </form>
  );
}
