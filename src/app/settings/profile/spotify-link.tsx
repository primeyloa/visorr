"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Notice } from "@/lib/spotify/pure";

export default function SpotifyLink({ setup, linked, name, notice }: { setup: boolean; linked: boolean; name: string | null; notice: Notice | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Notice | null>(notice);

  async function unlink() {
    setBusy(true);
    const res = await fetch("/api/spotify/unlink", { method: "POST" });
    setBusy(false);
    if (res.ok) {
      setMsg({ tone: "ok", text: "Spotify unlinked." });
      router.refresh();
    } else setMsg({ tone: "bad", text: "Could not unlink. Try again." });
  }

  return (
    <section className="stack" aria-label="Spotify">
      <h2>Spotify</h2>
      {!setup ? (
        <p className="muted">Spotify not set up yet.</p>
      ) : linked ? (
        <div className="row">
          <span>Linked as {name ?? "Spotify user"}</span>
          <button type="button" className="danger" onClick={unlink} disabled={busy}>Unlink</button>
        </div>
      ) : (
        <div><a className="btn" href="/api/spotify/login">Link Spotify</a></div>
      )}
      {msg && <p className={msg.tone === "bad" ? "error-text" : "muted"} role="status">{msg.text}</p>}
    </section>
  );
}
