import { createClient } from "@/lib/supabase/server";

export type RoomCard = { slug: string; name: string; kind: "genre" | "user"; member_count: number; story_count: number; art_url: string | null; is_member: boolean };
export type RoomInfo = { slug: string; name: string; kind: "genre" | "user"; created_at: string; member_count: number; creator: string | null; is_member: boolean; is_owner: boolean };
export type RoomPost = { story_id: string; username: string; color: string; note: string | null; created_at: string; song_id: string; title: string; artist: string; art_url: string | null; preview_url: string | null };
export type RoomSong = { song_id: string; title: string; artist: string; art_url: string | null; preview_url: string | null; plays: number };
export type RoomMember = { username: string; color: string; joined_at: string };

// The server client carries the visitor's session when there is one, so is_member / is_owner are right.
// Signed out it acts as anon, which can call the public read functions.
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(`${fn} failed`, error);
    throw new Error(error.message);
  }
  return (data ?? []) as T[];
}

/** Signed in: first make sure every genre has a room (idempotent). A failure is only logged. */
export async function syncGenreRooms(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("sync_genre_rooms");
  if (error) console.error("sync_genre_rooms failed", error);
}

export async function loadRooms(): Promise<RoomCard[]> {
  const rows = await rpc<RoomCard>("room_list", { p_limit: 100 });
  return rows.map((r) => ({ ...r, member_count: Number(r.member_count), story_count: Number(r.story_count) }));
}

/** null when there is no such room. */
export async function loadRoom(slug: string): Promise<RoomInfo | null> {
  const r = (await rpc<RoomInfo>("room_get", { p_slug: slug }))[0];
  return r ? { ...r, member_count: Number(r.member_count) } : null;
}

export const loadRoomFeed = (slug: string, limit = 40) => rpc<RoomPost>("room_feed", { p_slug: slug, p_limit: limit });
export const loadRoomMembers = (slug: string, limit = 30) => rpc<RoomMember>("room_members_list", { p_slug: slug, p_limit: limit });
export async function loadRoomSongs(slug: string, limit = 10): Promise<RoomSong[]> {
  const rows = await rpc<RoomSong>("room_top_songs", { p_slug: slug, p_days: 7, p_limit: limit });
  return rows.map((r) => ({ ...r, plays: Number(r.plays) }));
}
