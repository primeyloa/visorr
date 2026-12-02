"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Kind = "story" | "comment" | "room";

/** Remove button. Uses the same routes as everyone else; the database lets only an admin remove other people's items. */
export default function Remove({ kind, id }: { kind: Kind; id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go() {
    if (!confirm(`Remove this ${kind}?`)) return;
    setBusy(true);
    setErr("");
    const res = await (kind === "story"
      ? fetch(`/api/stories/${id}`, { method: "DELETE" })
      : kind === "comment"
        ? fetch(`/api/comments?id=${id}`, { method: "DELETE" })
        : fetch("/api/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "delete", slug: id }) })
    ).catch(() => null);
    if (res?.ok) router.refresh();
    else {
      setBusy(false);
      setErr("Could not remove");
    }
  }

  return (
    <span>
      <button type="button" className="danger" onClick={go} disabled={busy}>{busy ? "Removing..." : "Remove"}</button>
      {err && <span className="muted"> {err}</span>}
    </span>
  );
}
