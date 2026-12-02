// Pure room rules. No imports, so plain node can test them. Keep in sync with supabase/migrations/0010_rooms.sql.
export const ROOM_SLUG_RE = /^[a-z0-9-]{3,30}$/;
export const ROOM_NAME_MIN = 3;
export const ROOM_NAME_MAX = 40;

/** "Afrobeats x Drill Hybrid!" -> "afrobeats-x-drill-hybrid". Result may still be too short: check with ROOM_SLUG_RE. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
}

/** Trimmed name or null when it is too short, too long or has control characters. */
export function cleanRoomName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (t.length < ROOM_NAME_MIN || t.length > ROOM_NAME_MAX || /[\u0000-\u001f\u007f]/.test(t)) return null;
  return t;
}

/** Room slug from user input, or null. Exact match only: no lowercasing, so "Rap" is rejected, not rewritten. */
export function cleanRoomSlug(v: unknown): string | null {
  return typeof v === "string" && ROOM_SLUG_RE.test(v) ? v : null;
}

/** Maps a database error message from the room functions to an HTTP status and a friendly line. */
export function roomError(message: string): { status: number; error: string } {
  const m = message.trim();
  if (m.includes("not_signed_in")) return { status: 401, error: "Log in first" };
  if (m.includes("one_per_day")) return { status: 429, error: "You can start one room per day. Try tomorrow." };
  if (m.includes("slug_taken")) return { status: 409, error: "That address is taken. Pick another." };
  if (m.includes("bad_slug")) return { status: 400, error: "Address must be 3-30 letters, numbers or dashes" };
  if (m.includes("bad_name")) return { status: 400, error: "Name must be 3-40 characters" };
  if (m.includes("no_room")) return { status: 404, error: "No such room" };
  if (m.includes("not_allowed")) return { status: 403, error: "Only the creator can delete a room" };
  return { status: 500, error: "Something went wrong. Try again." };
}
