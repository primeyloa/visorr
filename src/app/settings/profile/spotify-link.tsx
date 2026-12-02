"use client";

import { Headphones, Unlink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Notice } from "@/lib/spotify/pure";

/** The Link / Unlink control. The page around it owns the heading. */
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
    <div className="stack sp-ctl">
      {!setup ? (
        <p className="muted">Spotify is not set up on this site yet.</p>
      ) : linked ? (
        <div className="sp-on">
          <span className="ico-badge on"><Headphones aria-hidden="true" strokeWidth={1.9} /></span>
          <div className="sp-who"><span className="muted">Connected as</span><strong>{name ?? "Spotify user"}</strong></div>
          <button type="button" className="danger" onClick={unlink} disabled={busy}><Unlink aria-hidden="true" size={16} />{busy ? "Unlinking..." : "Unlink"}</button>
        </div>
      ) : (
        <a className="btn big" href="/api/spotify/login"><Headphones aria-hidden="true" size={22} strokeWidth={1.9} />Link Spotify</a>
      )}
      {msg && <p className={msg.tone === "bad" ? "error-text" : "muted"} role="status">{msg.text}</p>}
    </div>
  );
}
