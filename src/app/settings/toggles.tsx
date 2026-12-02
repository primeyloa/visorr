"use client";

import { useState } from "react";
import type { Settings, SettingKey } from "@/lib/settings/rules";

export type ToggleItem = { key: SettingKey; label: string; hint?: string };

/** A list of on/off switches. Each change saves at once; a failed save puts the switch back. */
export default function Toggles({ items, initial }: { items: ToggleItem[]; initial: Settings }) {
  const [vals, setVals] = useState(initial);
  const [msg, setMsg] = useState("");

  async function flip(key: SettingKey) {
    const next = !vals[key];
    setVals((v) => ({ ...v, [key]: next }));
    setMsg("");
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ [key]: next }),
    }).catch(() => null);
    if (!res?.ok) {
      setVals((v) => ({ ...v, [key]: !next }));
      setMsg("Could not save. Try again.");
    }
  }

  return (
    <div className="stack">
      {items.map((it) => (
        <label key={it.key} className="row" style={{ alignItems: "center", gap: ".75rem" }}>
          <input type="checkbox" role="switch" checked={vals[it.key]} onChange={() => flip(it.key)} style={{ flex: "0 0 auto", width: "1.25rem", height: "1.25rem" }} />
          <span>{it.label}{it.hint && <span className="muted"> {it.hint}</span>}</span>
        </label>
      ))}
      {msg && <p className="error-text" role="alert">{msg}</p>}
    </div>
  );
}
