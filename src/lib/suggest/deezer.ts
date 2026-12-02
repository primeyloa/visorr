import type { Song } from "./rank";

// Deezer public API, no key. Every call is cached by Next (revalidate), has a hard timeout,
// and returns null/[] on any failure: suggestions are a bonus and must never break a page.
const BASE = "https://api.deezer.com";
const TIMEOUT_MS = 2500;

async function get<T>(path: string, revalidate = 3600): Promise<T | null> {
  try {
    const r = await fetch(`${BASE}${path}`, { next: { revalidate }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r.ok) return null;
    const j = (await r.json()) as T & { error?: unknown };
    return j && !j.error ? j : null;
  } catch {
    return null;
  }
}

type DTrack = {
  id: number; title: string; preview?: string;
  artist?: { name: string };
  album?: { cover_medium?: string };
};

function toSong(t: DTrack): Song | null {
  if (!t?.id || !t.title || !t.artist?.name) return null;
  return { id: String(t.id), title: t.title, artist: t.artist.name, art_url: t.album?.cover_medium ?? null, preview_url: t.preview || null };
}
const songs = (d?: DTrack[]) => (d ?? []).map(toSong).filter((s): s is Song => !!s);

export async function artistId(name: string): Promise<number | null> {
  const j = await get<{ data?: { id: number }[] }>(`/search/artist?limit=1&q=${encodeURIComponent(name)}`, 86400);
  return j?.data?.[0]?.id ?? null;
}

export async function artistTop(id: number, limit = 5): Promise<Song[]> {
  const j = await get<{ data?: DTrack[] }>(`/artist/${id}/top?limit=${limit}`);
  return songs(j?.data);
}

export async function relatedArtists(id: number, limit = 3): Promise<number[]> {
  const j = await get<{ data?: { id: number }[] }>(`/artist/${id}/related?limit=${limit}`, 86400);
  return (j?.data ?? []).map((a) => a.id);
}

/** Overall chart (genre 0) or one Deezer genre chart. */
export async function chart(genreId = 0, limit = 12): Promise<Song[]> {
  const j = await get<{ data?: DTrack[] }>(`/chart/${genreId}/tracks?limit=${limit}`);
  return songs(j?.data);
}

/** Deezer genre id by name (case-insensitive). null when unknown. */
export async function deezerGenreId(name: string): Promise<number | null> {
  const j = await get<{ data?: { id: number; name: string }[] }>("/genre", 86400);
  const hit = j?.data?.find((g) => g.name.trim().toLowerCase() === name.trim().toLowerCase());
  return hit && hit.id > 0 ? hit.id : null;
}
