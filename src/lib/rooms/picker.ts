// Pure helpers for the room picker. No imports, so plain node can test them.
export type RoomRow = { slug: string; name: string; kind?: string };
export type Opt = { value: string; label: string; hint: string; icon: "feed" | "genre" | "room" };
export type Group = { title: string; options: Opt[] };

export const FEED: Opt = { value: "", label: "Just the feed", hint: "Everyone who follows you sees it", icon: "feed" };
export const SEARCH_AT = 8;

/** Feed first, then genre rooms, then the viewer's own rooms. Empty groups are dropped. */
export function groupRooms(rooms: RoomRow[]): Group[] {
  const genre = rooms.filter((r) => r.kind === "genre").map<Opt>((r) => ({ value: r.slug, label: r.name, hint: "Genre room", icon: "genre" }));
  const mine = rooms.filter((r) => r.kind !== "genre").map<Opt>((r) => ({ value: r.slug, label: r.name, hint: "Room you joined", icon: "room" }));
  return [{ title: "Feed", options: [FEED] }, { title: "Genre rooms", options: genre }, { title: "Your rooms", options: mine }].filter((g) => g.options.length);
}

/** Case-insensitive contains filter. Empty query keeps everything. The Feed option always stays. */
export function filterGroups(groups: Group[], q: string): Group[] {
  const t = q.trim().toLowerCase();
  if (!t) return groups;
  return groups
    .map((g) => ({ ...g, options: g.options.filter((o) => o.value === "" || o.label.toLowerCase().includes(t)) }))
    .filter((g) => g.options.length);
}

/** Index of the next option (after `from`, wrapping) whose label starts with `typed`. -1 when none. */
export function typeahead(labels: string[], typed: string, from: number): number {
  const t = typed.toLowerCase();
  if (!t) return -1;
  for (let i = t.length > 1 ? 0 : 1; i <= labels.length; i++) {
    const j = (from + i) % labels.length;
    if (labels[j].toLowerCase().startsWith(t)) return j;
  }
  return -1;
}
