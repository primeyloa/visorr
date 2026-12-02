"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Action = "join" | "leave" | "delete";

/** Join / leave for everyone, delete for the creator. Signed-out visitors go to login. */
export default function RoomActions({ slug, signedIn, isMember, isOwner, isAdmin = false }: { slug: string; signedIn: boolean; isMember: boolean; isOwner: boolean; isAdmin?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run(action: Action) {
    if (!signedIn) return router.push("/login");
    if (action === "delete" && !confirm(isOwner ? "Delete this room? Its Stories stay on the feed." : "Remove this room? Its Stories stay on the feed.")) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, slug }),
      });
      if (!res.ok) {
        setMsg((await res.json().catch(() => ({}))).error ?? "Something went wrong. Try again.");
      } else if (action === "delete") {
        router.push("/rooms");
      }
      router.refresh();
    } catch {
      setMsg("Something went wrong. Try again.");
    }
    setBusy(false);
  }

  return (
    <div className="row">
      {isMember ? (
        <button className="btn ghost" disabled={busy} onClick={() => run("leave")}>Leave</button>
      ) : (
        <button disabled={busy} onClick={() => run("join")}>Join</button>
      )}
      {isOwner && <button className="danger" disabled={busy} onClick={() => run("delete")}>Delete room</button>}
      {isAdmin && !isOwner && <button className="danger" disabled={busy} onClick={() => run("delete")}>Remove</button>}
      {msg && <p className="error" role="alert">{msg}</p>}
    </div>
  );
}
