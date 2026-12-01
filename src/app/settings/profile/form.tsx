"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { USERNAME_RE } from "@/lib/profile/constants";

export default function RenameForm({ current, lockedUntil }: { current: string; lockedUntil: string | null }) {
  const [name, setName] = useState(current);
  const [remote, setRemote] = useState<{ n: string; ok: boolean } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const n = name.trim().toLowerCase();
  const same = n === current;
  const bad = !USERNAME_RE.test(n);
  const hint = lockedUntil ? `You can change your name again on ${lockedUntil}`
    : same ? "This is your name now. You can change it once every 14 days."
    : bad ? "Use 3 to 20 letters, numbers or _"
    : remote?.n === n ? (remote.ok ? "Free" : "That name is taken") : "Checking...";

  useEffect(() => {
    if (lockedUntil || same || !USERNAME_RE.test(n)) return;
    let stale = false;
    const t = setTimeout(async () => {
      const { data, error } = await createClient().rpc("username_available", { p_username: n });
      if (!stale && !error) setRemote({ n, ok: !!data });
    }, 350);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [n, same, lockedUntil]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: n }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok) {
      router.push(`/u/${j.username}`);
      router.refresh();
      return;
    }
    setBusy(false);
    setMsg(j.error ?? "Could not save");
  }

  const ready = !lockedUntil && !same && !bad && remote?.n === n && remote.ok && !busy;
  return (
    <form onSubmit={submit} className="stack">
      <h1>Edit profile</h1>
      <label htmlFor="username">Username</label>
      <input id="username" value={name} onChange={(e) => setName(e.target.value)} disabled={!!lockedUntil} autoComplete="off" autoCapitalize="none" maxLength={20} />
      <p className={hint === "That name is taken" || bad ? "error-text" : "muted"} aria-live="polite">{hint}</p>
      <button disabled={!ready}>{busy ? "Saving..." : "Save name"}</button>
      {msg && <p className="error-text" role="alert">{msg}</p>}
    </form>
  );
}
