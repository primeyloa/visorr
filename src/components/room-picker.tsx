"use client";

import { useEffect, useState } from "react";

type R = { slug: string; name: string };

/** Optional "Post into a room". Renders nothing when signed out or in no rooms, so the post flow looks as before. */
export default function RoomPicker({ value, onChange }: { value: string; onChange: (slug: string) => void }) {
  const [rooms, setRooms] = useState<R[]>([]);
  useEffect(() => {
    let live = true;
    fetch("/api/rooms")
      .then((r) => (r.ok ? r.json() : { rooms: [] }))
      .then((d) => { if (live) setRooms(d.rooms ?? []); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  if (!rooms.length) return null;
  return (
    <label className="stack">
      <span className="muted">Post into a room (optional)</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Post into a room">
        <option value="">Just the feed</option>
        {rooms.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
      </select>
    </label>
  );
}
