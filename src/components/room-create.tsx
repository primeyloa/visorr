"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cleanRoomName, cleanRoomSlug, slugify } from "@/lib/rooms/rules";
import EmojiInput from "@/components/emoji-input";

/** "Start a room": name plus a web address. The address follows the name until you edit it. */
export default function RoomCreate({ initialName = "", signedIn }: { initialName?: string; signedIn: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [slug, setSlug] = useState(slugify(initialName));
  const [touched, setTouched] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!signedIn) return router.push("/login");
    const n = cleanRoomName(name);
    const s = cleanRoomSlug(slug);
    if (!n) return setMsg("Name must be 3-40 characters");
    if (!s) return setMsg("Address must be 3-30 lowercase letters, numbers or dashes");
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", slug: s, name: n }),
      });
      if (res.ok) return router.push(`/rooms/${s}`);
      setMsg((await res.json().catch(() => ({}))).error ?? "Something went wrong. Try again.");
    } catch {
      setMsg("Something went wrong. Try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="stack">
      <div className="row">
        <EmojiInput
          value={name}
          maxLength={40}
          placeholder="Room name"
          aria-label="Room name"
          required
          onValue={(v) => { setName(v); if (!touched) setSlug(slugify(v)); }}
        />
        <input
          value={slug}
          maxLength={30}
          placeholder="web-address"
          aria-label="Room address"
          required
          onChange={(e) => { setTouched(true); setSlug(e.target.value.toLowerCase()); }}
        />
      </div>
      <button disabled={busy}>{busy ? "Starting..." : signedIn ? "Start the room" : "Log in to start a room"}</button>
      {msg && <p className="error" role="alert">{msg}</p>}
      <p className="muted">One new room per day.</p>
    </form>
  );
}
