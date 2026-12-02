import { createClient } from "@/lib/supabase/server";
import type { Me } from "@/lib/profile/data";
import { artistId, artistTop, chart, deezerGenreId, relatedArtists } from "./deezer";
import { freshPreview, genreCounts, genreTopSongs } from "@/lib/genre-lab/data";
import { dnaBars } from "@/lib/profile/dna";
import { linkState, spotifyTop } from "@/lib/spotify/api";
import { loadSettings } from "@/lib/settings/data";
import { artistWeights, genrePairs, pickForYou, type Group, type Song, type Taste } from "./rank";

export type Suggestions = {
  picks: Song[]; // "Picked for you" (or the chart when signed out / no taste yet)
  because: { artist: string; songs: Song[] } | null; // "Because you posted <artist>"
  personal: boolean;
  spotify?: "linked" | "available"; // absent when Spotify is not set up or the viewer is signed out
};

type SongRow = { title: string; artist: string; genre: string | null; art_url: string | null; preview_url: string | null; id: string };
type Joined = { songs: SongRow | SongRow[] | null };
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
const toSong = (r: SongRow | null): Song | null =>
  r ? { id: r.id, title: r.title, artist: r.artist, genre: r.genre, art_url: r.art_url, preview_url: r.preview_url } : null;
const cols = "songs(id,title,artist,genre,art_url,preview_url)";
const compact = (l: (Song | null)[]) => l.filter((s): s is Song => !!s);

/** Extension point: a linked streaming account adds songs here. Each source returns songs, best first. */
export type ExtraSource = (userId: string) => Promise<Song[]>;
const spotifySongs: ExtraSource = async (id) => ((await spotifyTop(id))?.songs ?? []) as Song[];
export const extraSources: ExtraSource[] = [spotifySongs];

/** The viewer's own taste, read through their own session (RLS). A failed read counts as empty. */
export async function loadTaste(userId: string, useSpotify = true): Promise<Taste> {
  const db = await createClient();
  const [mine, react, follows, prof] = await Promise.all([
    db.from("stories").select(cols).eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    db.from("reactions").select(`stories(${cols})`).eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    db.from("follows").select("followee_id").eq("follower_id", userId).limit(50),
    db.from("profiles").select("fav_genres").eq("id", userId).maybeSingle(),
  ]);
  const ids = ((follows.data ?? []) as { followee_id: string }[]).map((f) => f.followee_id);
  const theirs = ids.length
    ? await db.from("stories").select(cols).in("user_id", ids).order("created_at", { ascending: false }).limit(100)
    : { data: [] };
  const rows = (d: unknown) => ((d ?? []) as Joined[]).map((r) => toSong(one(r.songs)));
  const liked = ((react.data ?? []) as { stories: Joined | Joined[] | null }[]).map((r) => toSong(one(one(r.stories)?.songs ?? null)));
  const extra = (await Promise.all((useSpotify ? extraSources : []).map((f) => f(userId).catch(() => [] as Song[])))).flat();
  const spGenres = [...new Set(((useSpotify ? await spotifyTop(userId) : null)?.genres ?? []).map((g) => g.toLowerCase()))].slice(0, 6);
  return {
    stories: compact(rows(mine.data)),
    liked: compact(liked),
    follows: compact([...rows(theirs.data), ...extra]),
    favGenres: [...new Set([...((prof.data as { fav_genres?: string[] } | null)?.fav_genres ?? []), ...spGenres])],
  };
}

/** Deezer songs near one artist: their own top tracks, plus tops of related artists. */
async function nearArtist(name: string): Promise<{ own: Song[]; related: Song[] }> {
  const id = await artistId(name);
  if (!id) return { own: [], related: [] };
  const rel = await relatedArtists(id, 3);
  const [own, ...tops] = await Promise.all([artistTop(id, 5), ...rel.map((r) => artistTop(r, 4))]);
  return { own, related: tops.flat() };
}

/** Never throws: any failure gives the chart, or an empty list when Deezer is down. */
export async function loadSuggestions(me: Me, limit = 6): Promise<Suggestions> {
  if (me.state !== "ready") return suggest(me, limit);
  const [out, sp] = await Promise.all([suggest(me, limit), linkState()]);
  return sp.setup ? { ...out, spotify: sp.linked ? "linked" : "available" } : out;
}

async function suggest(me: Me, limit: number): Promise<Suggestions> {
  const fallback = async (): Promise<Suggestions> => ({ picks: (await chart(0, limit * 2)).slice(0, limit), because: null, personal: false });
  if (me.state !== "ready") return fallback();
  try {
    const st = await loadSettings(me.id);
    if (!st.suggest_personal) return fallback(); // Settings > Suggestions
    const taste = await loadTaste(me.id, st.suggest_spotify);
    const weights = artistWeights(taste).slice(0, 3);
    if (!weights.length && !taste.favGenres.length) return fallback();

    const latest = taste.stories[0]?.artist;
    const names = [...new Set([...(latest ? [latest] : []), ...weights.map((w) => w.artist)])].slice(0, 3);
    const near = await Promise.all(names.map(nearArtist));
    const groups: Group[] = near.flatMap((n, i) => {
      const w = weights.find((x) => x.artist === names[i])?.weight ?? 1;
      return [{ weight: w, songs: n.related }, { weight: w * 0.6, songs: n.own }];
    });
    const genreIds = await Promise.all(taste.favGenres.slice(0, 2).map(deezerGenreId));
    const charts = await Promise.all(genreIds.filter((g): g is number => g != null).map((g) => chart(g, 8)));
    charts.forEach((songs) => groups.push({ weight: 1, songs }));

    const posted = taste.stories;
    const picks = pickForYou(groups, posted, limit);
    const bi = latest ? names.indexOf(latest) : -1;
    const because = bi >= 0 ? pickForYou([{ weight: 1, songs: [...near[bi].related, ...near[bi].own] }], posted, 6, 2) : [];
    if (!picks.length) return fallback();
    return { picks, because: because.length ? { artist: names[bi], songs: because } : null, personal: true };
  } catch (e) {
    console.error("suggestions failed", e);
    return fallback();
  }
}

export type LabSuggestions = { pairs: { a: string; b: string; examples: Song[] }[] };

/** Genre pairs to mix, with a few example songs the viewer has not posted. Throws on database errors. */
export async function loadLabSuggestions(me: Me): Promise<LabSuggestions> {
  const all = (await genreCounts()).map((g) => g.genre);
  let mine: string[] = [];
  let posted: Song[] = [];
  if (me.state === "ready") {
    const st = await loadSettings(me.id);
    const t = st.suggest_personal ? await loadTaste(me.id, st.suggest_spotify).catch(() => null) : null;
    if (t) {
      posted = t.stories;
      mine = [...dnaBars(t.stories.map((s) => s.genre), 4).map((b) => b.genre), ...t.favGenres];
    }
  }
  const pairs = genrePairs(mine, all, 3);
  const names = [...new Set(pairs.flat())];
  const tops = new Map(await Promise.all(names.map(async (g) => [g, await genreTopSongs(g, 30).catch(() => [])] as const)));
  const taken = new Set(posted.map((s) => s.id));
  const some = (g: string) => (tops.get(g) ?? []).filter((s) => !taken.has(s.id)).slice(0, 2);
  // Stored preview links expire: refresh them, but wait at most 2.5s so the page never hangs.
  const fresh = (s: Song) => Promise.race([freshPreview(s), new Promise<Song>((r) => setTimeout(() => r(s), 2500))]);
  return { pairs: await Promise.all(pairs.map(async ([a, b]) => ({ a, b, examples: await Promise.all([...some(a), ...some(b)].map(fresh)) }))) };
}
