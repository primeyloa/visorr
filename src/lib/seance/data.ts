import { createClient } from "@supabase/supabase-js";
import { freshPreview } from "@/lib/genre-lab/data";
import { rankForgotten, sleepLabel, type Candidate, type Revived } from "./rank";

// Anon client: /seance is public and the function returns no private data.
const anon = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

export type Seance = { songs: Revived[]; seeded: boolean };

// Demo fallback so the page is never empty. Looked up on Deezer at request time (cached 1 day).
// shortcut: fixed list of ten old favourites, replace with a real archive once the app has history.
const SEED = [
  "Daft Punk Digital Love", "Outkast Hey Ya", "Amy Winehouse Back to Black", "Fela Kuti Water No Get Enemy",
  "Whitney Houston I Wanna Dance with Somebody", "Gorillaz Feel Good Inc", "Michael Jackson Billie Jean",
  "Sade Smooth Operator", "Kanye West Gold Digger", "Burna Boy Ye",
];

async function seedSong(q: string, i: number): Promise<Revived | null> {
  try {
    const r = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=1`, { next: { revalidate: 86400 } });
    const t = (await r.json())?.data?.[0];
    if (!t?.id) return null;
    const days = 400 + i * 97;
    return {
      song_id: String(t.id), title: t.title, artist: t.artist?.name ?? "Unknown",
      art_url: t.album?.cover_medium ?? null, preview_url: t.preview ?? null,
      first_username: null, first_color: null,
      first_at: new Date(Date.now() - (days + 200) * 86_400_000).toISOString(),
      last_at: new Date(Date.now() - days * 86_400_000).toISOString(),
      story_count: 1, reaction_count: 0, slept_days: days, label: sleepLabel(days),
    };
  } catch {
    return null;
  }
}

export async function loadSeance(): Promise<Seance> {
  const { data, error } = await anon().rpc("seance_candidates", { p_limit: 100 });
  // PGRST202: 0011_seance.sql not applied yet. Show the demo spirits instead of an error.
  if (error && error.code !== "PGRST202") {
    console.error("seance_candidates failed", error);
    throw new Error(error.message);
  }
  const rows = ((data ?? []) as (Candidate & { story_count: number | string; reaction_count: number | string })[])
    .map((r) => ({ ...r, story_count: Number(r.story_count), reaction_count: Number(r.reaction_count) }));
  let songs = rankForgotten(rows, new Date());
  let seeded = false;
  if (songs.length === 0) {
    songs = (await Promise.all(SEED.map(seedSong))).filter((s): s is Revived => !!s);
    seeded = songs.length > 0;
  }
  // Deezer preview links expire, so refresh them.
  const fresh = await Promise.all(songs.map((s) => freshPreview({ ...s, id: s.song_id })));
  return { songs: fresh, seeded };
}
