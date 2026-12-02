"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteConfirmed } from "@/lib/settings/rules";
import LogoutButton from "@/components/logout-button";

/** Your data (download) and the danger zone (typed confirmation, then delete). */
export default function Danger({ username }: { username: string }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function del() {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm: typed }),
    }).catch(() => null);
    if (res?.ok) {
      router.push("/");
      router.refresh();
      return;
    }
    setBusy(false);
    setMsg((await res?.json().catch(() => ({})))?.error ?? "Could not delete. Try again.");
  }

  return (
    <div className="stack">
      <div className="row">
        <a className="btn ghost" href="/api/account/export" download>Download my data (JSON)</a>
        <LogoutButton />
      </div>
      <h3>Delete my account and content</h3>
      <p className="muted">This removes your Stories, comments, reactions, follows, rooms you made and your profile. It cannot be undone. Your login email stays on file until the owner removes it.</p>
      <label htmlFor="del">Type DELETE (or your username) to confirm</label>
      <input id="del" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" />
      <button type="button" className="danger" disabled={busy || !deleteConfirmed(typed, username)} onClick={del}>
        {busy ? "Deleting..." : "Delete everything"}
      </button>
      {msg && <p className="error-text" role="alert">{msg}</p>}
    </div>
  );
}
