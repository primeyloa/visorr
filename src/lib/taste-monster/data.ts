import { createClient } from "@supabase/supabase-js";
import { monsterName, stitchMix } from "./mix";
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
