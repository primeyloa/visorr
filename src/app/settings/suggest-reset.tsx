"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SuggestReset() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  async function reset() {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reset: "suggestions" }),
    }).catch(() => null);
    setMsg(res?.ok ? "Suggestions are back to the defaults." : "Could not reset. Try again.");
    if (res?.ok) router.refresh();
  }
  async function clear() {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clear: "searches" }),
    }).catch(() => null);
    setMsg(res?.ok ? "Search history cleared." : "Could not clear. Try again.");
  }
  return (
    <div className="stack">
      <button type="button" className="btn ghost" onClick={clear}>Clear search history</button>
      <button type="button" className="btn ghost" onClick={reset}>Reset suggestions</button>
      {msg && <p className="muted" aria-live="polite">{msg}</p>}
    </div>
  );
}
