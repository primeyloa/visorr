// Room options for the picker. No imports, so plain node can test them.
import type { Group, Opt } from "../select-menu";

export type RoomRow = { slug: string; name: string; kind?: string };

export const FEED: Opt = { value: "", label: "Just the feed", hint: "Everyone who follows you sees it", icon: "feed", group: "Feed", keep: true };

/** Feed first, then genre rooms, then the viewer's own rooms. Empty groups are dropped. */
export function groupRooms(rooms: RoomRow[]): Group[] {
  const genre = rooms.filter((r) => r.kind === "genre").map<Opt>((r) => ({ value: r.slug, label: r.name, hint: "Genre room", icon: "genre" }));
  const mine = rooms.filter((r) => r.kind !== "genre").map<Opt>((r) => ({ value: r.slug, label: r.name, hint: "Room you joined", icon: "room" }));
  return [{ title: "Feed", options: [FEED] }, { title: "Genre rooms", options: genre }, { title: "Your rooms", options: mine }].filter((g) => g.options.length);
}
