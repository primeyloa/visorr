"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DeleteStory({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function remove() {
    if (!confirm("Delete this Story?")) return;
    setBusy(true);
    setErr("");
    const res = await fetch(`/api/stories/${id}`, { method: "DELETE" });
    if (res.ok) {
      router.refresh();
    } else {
      setBusy(false);
      setErr("Could not delete");
    }
  }

  return (
    <span className="del">
      <button type="button" className="danger" onClick={remove} disabled={busy}>{busy ? "Deleting..." : "Delete"}</button>
      {err && <span className="muted"> {err}</span>}
    </span>
  );
}
