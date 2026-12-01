import { createClient } from "@supabase/supabase-js";
import { loadBestMatches } from "@/lib/taste-monster/data";

export const UNLOCK_AT = 5;
export type Period = "month" | "all";

export type Wrapped = {
  period: Period;
  label: string; // "May 2026" or "All time"
  locked: boolean; // fewer than UNLOCK_AT Stories overall
  total: number; // all-time Stories
  stories: number; // Stories in the period
  songs: number;
  topArtist: { name: string; n: number } | null;
  topGenre: { name: string; n: number } | null;
  topSong: { id: string; title: string; artist: string; art: string | null } | null;
  longestStreak: number;
  friend: { username: string; score: number } | null;
};

// Anon client: Wrapped is public by username, like the profile.
const anon = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

export function parsePeriod(v: string | string[] | undefined): Period {
  return (Array.isArray(v) ? v[0] : v) === "all" ? "all" : "month";
}

/** First moment of this UTC month. */
export function monthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

type Row = {
  story_count: number | string; song_count: number | string; top_artist: string | null; top_artist_n: number | string | null;
  top_genre: string | null; top_genre_n: number | string | null; top_song_id: string | null; top_song_title: string | null;
  top_song_artist: string | null; top_song_art: string | null; longest_streak: number; total_story_count: number | string;
};

/** null when the user does not exist. Throws on a database error. */
export async function loadWrapped(username: string, period: Period): Promise<Wrapped | null> {
  const start = monthStart();
  const { data, error } = await anon().rpc("wrapped_stats", {
    p_username: username,
    p_since: period === "month" ? start.toISOString() : null,
  });
  if (error) {
    console.error("wrapped_stats failed", username, error);
    throw new Error(error.message);
  }
  const r = (data as Row[] | null)?.[0];
  if (!r) return null;
  const total = Number(r.total_story_count);
  const locked = total < UNLOCK_AT;
  let friend: Wrapped["friend"] = null;
  if (!locked) {
    // Decoration: a failure here leaves the friend card out instead of failing the page.
    const m = await loadBestMatches(username, 1).catch(() => null);
    friend = m?.matches[0] ?? null;
  }
  return {
    period,
    label: period === "all" ? "All time" : start.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
    locked,
    total,
    stories: Number(r.story_count),
    songs: Number(r.song_count),
    topArtist: r.top_artist ? { name: r.top_artist, n: Number(r.top_artist_n) } : null,
    topGenre: r.top_genre ? { name: r.top_genre, n: Number(r.top_genre_n) } : null,
    topSong: r.top_song_id ? { id: r.top_song_id, title: r.top_song_title ?? "", artist: r.top_song_artist ?? "", art: r.top_song_art } : null,
    longestStreak: Number(r.longest_streak) || 0,
    friend,
  };
}
