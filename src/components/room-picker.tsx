"use client";

import { useEffect, useMemo, useState } from "react";
import { Disc3, Hash, Users, type LucideIcon } from "lucide-react";
import { groupRooms, type RoomRow } from "@/lib/rooms/picker";
import SelectMenu from "./select-menu";

const ICON: Record<string, LucideIcon> = { feed: Disc3, genre: Hash, room: Users };

/** Optional "Post into a room". Renders nothing when signed out or in no rooms, so the post flow looks as before. */
export default function RoomPicker({ value, onChange }: { value: string; onChange: (slug: string) => void }) {
  const [rooms, setRooms] = useState<RoomRow[]>([]);

  useEffect(() => {
    let live = true;
    fetch("/api/rooms")
      .then((r) => (r.ok ? r.json() : { rooms: [] }))
      .then((d) => { if (live) setRooms(d.rooms ?? []); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const options = useMemo(() => groupRooms(rooms).flatMap((g) => g.options.map((o) => ({ ...o, group: g.title }))), [rooms]);
  if (!rooms.length) return null;
  return (
    <SelectMenu
      label="Post into a room (optional)"
      name="room_slug"
      value={value}
      onChange={onChange}
      options={options}
      icons={ICON}
      searchPlaceholder="Find a room"
      emptyText="No rooms match."
    />
  );
}
