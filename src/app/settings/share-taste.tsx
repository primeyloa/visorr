"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const PUBLIC = ["Your top artists (names and pictures)", "Your top tracks (names, artists and covers)", "Your top genres"];
const NEVER = ["What you listened to and when", "Your Spotify email, account ID or login"];

/** The "Share my Spotify taste publicly" switch. On saves a snapshot; off or Remove deletes it. */
export default function ShareTaste({ linked, on, asOf, username }: { linked: boolean; on: boolean; asOf: string; username: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run(action: "on" | "refresh" | "off" | "remove") {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/spotify/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setMsg(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Could not save. Try again.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="set-list">
      <label className="set-row">
        <span className="set-txt">Share my Spotify taste publicly{!linked && <span className="muted"> (link Spotify first)</span>}</span>
        <input type="checkbox" role="switch" className="sw" checked={on} disabled={busy || (!linked && !on)} onChange={() => run(on ? "off" : "on")} />
      </label>
      <p className="muted">It is your choice and it is off by default. When on, anyone with the link can see:</p>
      <ul className="ticks">{PUBLIC.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="muted">Never shared:</p>
      <ul className="ticks no">{NEVER.map((t) => <li key={t}>{t}</li>)}</ul>
      {on && (
        <>
          <p className="muted">Snapshot as of {asOf}. It does not update by itself. {" "}
            <Link href={`/u/${username}/taste`}>See your public page</Link></p>
          <div className="taste-actions">
            <button type="button" className="btn ghost" disabled={busy} onClick={() => run("refresh")}>Refresh snapshot</button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => run("remove")}>Remove my shared taste</button>
          </div>
        </>
      )}
      {msg && <p className="error-text" role="alert">{msg}</p>}
    </div>
  );
}
