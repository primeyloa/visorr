import { createClient } from "@supabase/supabase-js";
import { hybridList, hybridName, sharedArtists } from "./hybrid";

export type GenreCount = { genre: string; song_count: number };
export type GenreSongRow = {
  id: string; title: string; artist: string; genre: string | null;
  art_url: string | null; preview_url: string | null; story_count: number;
};

// Anon client: genre pages are public.
const anon = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

export async function genreCounts(): Promise<GenreCount[]> {
  const { data, error } = await anon().rpc("genre_counts");
  if (error) {
    console.error("genre_counts failed", error);
    throw new Error(error.message);
  }
  return ((data ?? []) as { genre: string; song_count: number | string }[]).map((r) => ({
    genre: r.genre, song_count: Number(r.song_count),
  }));
}

/** Empty array when the genre has no songs (or does not exist). */
export async function genreTopSongs(genre: string, limit = 50): Promise<GenreSongRow[]> {
  const { data, error } = await anon().rpc("genre_top_songs", { p_genre: genre, p_limit: limit });
  if (error) {
    console.error("genre_top_songs failed", genre, error);
    throw new Error(error.message);
  }
  type R = { song_id: string; title: string; artist: string; art_url: string | null; preview_url: string | null; genre: string | null; story_count: number | string };
  return ((data ?? []) as R[]).map((r) => ({
    id: r.song_id, title: r.title, artist: r.artist, genre: r.genre,
    art_url: r.art_url, preview_url: r.preview_url, story_count: Number(r.story_count),
  }));
}

// Deezer preview URLs are signed and expire, so re-fetch them.
export async function freshPreview<T extends { id: string; preview_url: string | null }>(t: T): Promise<T> {
  try {
    const r = await fetch(`https://api.deezer.com/track/${encodeURIComponent(t.id)}`, { next: { revalidate: 1800 } });
    const j = await r.json();
    return j?.preview ? { ...t, preview_url: j.preview } : t;
  } catch {
    return t;
  }
}

/** null when either genre has no songs. */
export async function loadHybrid(a: string, b: string) {
  const [sa, sb] = await Promise.all([genreTopSongs(a), genreTopSongs(b)]);
  if (!sa.length || !sb.length) return null;
  const list = await Promise.all(hybridList(sa, sb, 10).map(freshPreview));
  return {
    name: hybridName(sa[0].genre ?? a, sb[0].genre ?? b),
    list,
    shared: sharedArtists(sa, sb),
  };
}
