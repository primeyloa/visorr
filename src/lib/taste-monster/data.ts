import { createClient } from "@supabase/supabase-js";
import { monsterName, stitchMix } from "./mix";
import { rankMatches, type Candidate, type Match } from "./matches";
import { sharableSongs } from "@/lib/suggest/rank";
import { tasteScore, type Track } from "./score";

export type MixTrack = Track & { art_url: string | null; preview_url: string | null };
export type Monster = { a: string; b: string; score: number; name: string; mix: MixTrack[]; shared: number };

// Anon client: share links and og:image crawlers are not logged in.
const anon = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

type Row = { song_id: string; title: string; artist: string; art_url: string | null; preview_url: string | null; genre: string | null };

async function songsOf(username: string): Promise<MixTrack[]> {
  const { data, error } = await anon().rpc("taste_monster_songs", { p_username: username });
  if (error) {
    console.error("taste_monster_songs failed", username, error);
    throw new Error(error.message);
  }
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.song_id, title: r.title, artist: r.artist, genre: r.genre, art_url: r.art_url, preview_url: r.preview_url,
  }));
}

// Deezer preview URLs are signed and expire, so re-fetch them for the mix.
async function freshPreview(t: MixTrack): Promise<MixTrack> {
  try {
    const r = await fetch(`https://api.deezer.com/track/${encodeURIComponent(t.id)}`, { next: { revalidate: 1800 } });
    const j = await r.json();
    return j?.preview ? { ...t, preview_url: j.preview } : t;
  } catch {
    return t;
  }
}

/** null when either user has no songs (or does not exist). */
export async function loadMonster(a: string, b: string): Promise<Monster | null> {
  const [sa, sb] = await Promise.all([songsOf(a), songsOf(b)]);
  if (!sa.length || !sb.length) return null;
  const score = tasteScore(sa, sb);
  const mix = await Promise.all(stitchMix(sa, sb, 10).map(freshPreview));
  const ids = new Set(sb.map((t) => t.id));
  return { a, b, score, name: monsterName(sa, sb, score), mix, shared: sa.filter((t) => ids.has(t.id)).length };
}

export type BestMatches = { count: number; matches: Match[] };

/** Top matches for a user, scored over up to 200 other users. count = how many songs the user has.
 *  Throws on database errors. shortcut: scores in the app for <= 200 users, move to SQL beyond that. */
export async function loadBestMatches(username: string, limit = 5): Promise<BestMatches> {
  const mine = await songsOf(username);
  if (!mine.length) return { count: 0, matches: [] };
  const { data, error } = await anon().rpc("match_candidates", { p_username: username, p_limit: 200 });
  if (error) {
    console.error("match_candidates failed", username, error);
    throw new Error(error.message);
  }
  type R = { username: string; songs: { id: string; artist: string; genre: string | null }[] };
  const cands: Candidate[] = ((data ?? []) as R[]).map((r) => ({
    username: r.username,
    songs: (r.songs ?? []).map((x) => ({ id: x.id, title: x.id, artist: x.artist, genre: x.genre })),
  }));
  return { count: mine.length, matches: rankMatches(tasteScore, mine, cands, limit) };
}

/** Songs `other` has that `me` has not posted, closest to my taste first. Throws on database errors. */
export async function loadSharable(me: string, other: string, limit = 6): Promise<MixTrack[]> {
  const [mine, theirs] = await Promise.all([songsOf(me), songsOf(other)]);
  const pick = sharableSongs(mine, theirs, limit).map((p) => theirs.find((t) => t.id === p.id)!);
  return Promise.all(pick.map(freshPreview));
}
