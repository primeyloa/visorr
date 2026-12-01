import { createClient } from "@supabase/supabase-js";
import { aliasesOf, canonGenre } from "./canon";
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
  // Merge spellings that are not normalised in the database yet (e.g. "Rap" + "Rap/Hip Hop").
  const merged = new Map<string, number>();
  for (const r of (data ?? []) as { genre: string; song_count: number | string }[]) {
    const g = canonGenre(r.genre);
    if (g) merged.set(g, (merged.get(g) ?? 0) + Number(r.song_count));
  }
  return [...merged].map(([genre, song_count]) => ({ genre, song_count })).sort((a, b) => b.song_count - a.song_count || a.genre.localeCompare(b.genre));
}

/** Empty array when the genre has no songs (or does not exist). */
export async function genreTopSongs(genre: string, limit = 50): Promise<GenreSongRow[]> {
  // Ask for every stored spelling of the genre, then merge (same song never repeats).
  const names = aliasesOf(genre);
  const results = await Promise.all((names.length ? names : [genre]).map((n) => anon().rpc("genre_top_songs", { p_genre: n, p_limit: limit })));
  const bad = results.find((r) => r.error);
  if (bad?.error) {
    console.error("genre_top_songs failed", genre, bad.error);
    throw new Error(bad.error.message);
  }
  const seen = new Set<string>();
  const data = results.flatMap((r) => (r.data ?? []) as { song_id: string; story_count: number | string }[])
    .filter((r) => !seen.has(r.song_id) && seen.add(r.song_id))
    .sort((a, b) => Number(b.story_count) - Number(a.story_count))
    .slice(0, limit);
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
