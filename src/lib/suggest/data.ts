import { createClient } from "@/lib/supabase/server";
import type { Me } from "@/lib/profile/data";
import { artistId, artistTop, chart, deezerGenreId, relatedArtists } from "./deezer";
import { freshPreview, genreCounts, genreTopSongs } from "@/lib/genre-lab/data";
import { dnaBars } from "@/lib/profile/dna";
import { linkState, spotifyTop } from "@/lib/spotify/api";
import { loadSettings } from "@/lib/settings/data";
import { artistWeights, genrePairs, type Song, type Taste } from "./rank";
import { buildPicks, reasonLabel, recentTerms, trendSource, type Pick, type Source } from "./reasons";
import { makeCache } from "@/lib/spotify/play";

export type Suggestions = {
  picks: Pick[]; // "Picked for you" (or the chart when signed out / no taste yet). Each pick says why.
  because: { artist: string; songs: Song[] } | null; // "Because you posted <artist>"
  personal: boolean;
  spotify?: "linked" | "available"; // absent when Spotify is not set up or the viewer is signed out
  relink?: boolean; // linked, but the link lacks the recently-played scope: show "Re-link to improve picks"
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
export async function loadTaste(userId: string, useSpotify = true, useSearches = false): Promise<Taste> {
  const db = await createClient();
  const [mine, react, follows, prof, recent] = await Promise.all([
    db.from("stories").select(cols).eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    db.from("reactions").select(`stories(${cols})`).eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    db.from("follows").select("followee_id").eq("follower_id", userId).limit(50),
    db.from("profiles").select("fav_genres").eq("id", userId).maybeSingle(),
    useSearches ? db.rpc("search_recent", { p_limit: 10 }) : Promise.resolve({ data: [] as { q: string }[] }),
  ]);
  const ids = ((follows.data ?? []) as { followee_id: string }[]).map((f) => f.followee_id);
  const names = ids.length ? await db.from("profiles").select("id,username").in("id", ids) : { data: [] };
  const theirs = ids.length
    ? await db.from("stories").select(`user_id,${cols}`).in("user_id", ids).order("created_at", { ascending: false }).limit(100)
    : { data: [] };
  const rows = (d: unknown) => ((d ?? []) as Joined[]).map((r) => toSong(one(r.songs)));
  const liked = ((react.data ?? []) as { stories: Joined | Joined[] | null }[]).map((r) => toSong(one(one(r.stories)?.songs ?? null)));
  const extra = (await Promise.all((useSpotify ? extraSources : []).map((f) => f(userId).catch(() => [] as Song[])))).flat();
  const sp = useSpotify ? await spotifyTop(userId) : null;
  const spGenres = [...new Set((sp?.genres ?? []).map((g) => g.toLowerCase()))].slice(0, 6);
  const nameOf = new Map(((names.data ?? []) as { id: string; username: string | null }[]).map((p) => [p.id, p.username]));
  const byUser = new Map<string, Song[]>();
  for (const r of (theirs.data ?? []) as (Joined & { user_id: string })[]) {
    const s = toSong(one(r.songs));
    if (s) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), s]);
  }
  return {
    followed: [...byUser].flatMap(([id, songs]) => (nameOf.get(id) ? [{ name: nameOf.get(id)!, songs }] : [])),
    searches: recentTerms(((recent.data ?? []) as { q: string }[]).map((r) => r.q), 3),
    spotify: sp ? { artists: sp.artists.map((a) => a.name), recent: [...new Set(sp.recent.map((s) => s.artist))], relink: sp.relink } : null,
    stories: compact(rows(mine.data)),
    liked: compact(liked),
    follows: compact([...rows(theirs.data), ...extra]),
    favGenres: [...new Set([...((prof.data as { fav_genres?: string[] } | null)?.fav_genres ?? []), ...spGenres])],
  };
}

/** Deezer songs near one artist: their own top tracks, plus tops of related artists. */
async function nearArtist(name: string, relatedCount = 3): Promise<{ own: Song[]; related: Song[] }> {
  const id = await artistId(name);
  if (!id) return { own: [], related: [] };
  const rel = await relatedArtists(id, relatedCount);
  const [own, ...tops] = await Promise.all([artistTop(id, 5), ...rel.map((r) => artistTop(r, 4))]);
  return { own, related: tops.flat() };
}

const POPULAR = { kind: "trending", label: "Popular right now" } as const;
const cache = makeCache<Suggestions>(10 * 60 * 1000, 200); // per user; saves Deezer calls, cleared when settings change
export const forgetPicks = (userId: string) => cache.set(userId, undefined as never, 0);

/** Never throws: any failure gives the chart, or an empty list when Deezer is down. */
export async function loadSuggestions(me: Me, limit = 8): Promise<Suggestions> {
  if (me.state !== "ready") return suggest(me, limit);
  const [out, sp] = await Promise.all([suggest(me, limit), linkState()]);
  const base = sp.setup ? { ...out, spotify: sp.linked ? ("linked" as const) : ("available" as const) } : out;
  return sp.linked && out.relink ? base : { ...base, relink: undefined };
}

type TrendRow = { song_id: string; title: string; artist: string; genre: string | null; art_url: string | null; preview_url: string | null; score: number };
const trendSong = (r: TrendRow): Song & { score: number } => ({ id: r.song_id, title: r.title, artist: r.artist, genre: r.genre, art_url: r.art_url, preview_url: r.preview_url, score: Number(r.score) });

/** Trending songs from the database (needs 0016). Any error gives []. Uses the viewer's own session. */
export async function trending(scope: "room" | "genre" | "all", key: string | null, limit: number): Promise<(Song & { score: number })[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("trending_songs", { p_scope: scope, p_key: key, p_days: 7, p_limit: limit });
  if (error) { console.error("trending_songs failed", error.code); return []; }
  return ((data ?? []) as TrendRow[]).map(trendSong);
}

async function myRoomsTrending(): Promise<Source[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("my_rooms_trending", { p_days: 7 });
  if (error) { console.error("my_rooms_trending failed", error.code); return []; }
  const by = new Map<string, { name: string; rows: (Song & { score: number })[] }>();
  for (const r of (data ?? []) as (TrendRow & { room_slug: string; room_name: string })[]) {
    const cur = by.get(r.room_slug) ?? { name: r.room_name, rows: [] };
    cur.rows.push(trendSong(r));
    by.set(r.room_slug, cur);
  }
  return [...by.values()].slice(0, 3).map((g) => trendSource(g.rows, { kind: "trending", label: reasonLabel.trendRoom(g.name) }, 1.4));
}

type Near = { own: Song[]; related: Song[] };

/** All the reasoned sources for one signed-in user. Each part fails on its own. */
async function sourcesFor(taste: Taste): Promise<Source[]> {
  const soft = <T,>(p: Promise<T>, d: T) => p.catch(() => d);
  const posted = artistWeights({ ...taste, liked: [], follows: [] }).slice(0, 1).map((w) => w.artist);
  const liked = artistWeights({ stories: [], liked: taste.liked, follows: [], favGenres: [] }).slice(0, 1).map((w) => w.artist);
  const listen = [...new Set([...(taste.spotify?.artists.slice(0, 2) ?? []), ...(taste.spotify?.recent.slice(0, 1) ?? [])])].slice(0, 3);
  const searches = (taste.searches ?? []).slice(0, 2);
  const nears = await Promise.all([...posted, ...listen, ...liked, ...searches].map((n) => soft(nearArtist(n, 2), { own: [], related: [] } as Near)));
  const src: Source[] = [];
  const add = (reason: Source["reason"], w: number, n: Near) => {
    src.push({ reason, weight: w, songs: n.related }, { reason, weight: w * 0.6, songs: n.own });
  };
  let i = 0;
  posted.forEach((a) => add({ kind: "posted", label: reasonLabel.posted(a) }, 3, nears[i++]));
  listen.forEach((a, k) => add({ kind: "listen", label: reasonLabel.listen(a) }, 3.2 - k * 0.3, nears[i++]));
  liked.forEach(() => add({ kind: "likes", label: reasonLabel.likes() }, 2.2, nears[i++]));
  searches.forEach((q, k) => add({ kind: "searches", label: reasonLabel.searches(q) }, 2 - k * 0.3, nears[i++]));
  for (const f of (taste.followed ?? []).slice(0, 2)) src.push({ reason: { kind: "follows", label: reasonLabel.follows(f.name) }, weight: 1.6, songs: f.songs.slice(0, 6) });

  const genre = taste.favGenres[0];
  const [rooms, g, all] = await Promise.all([
    soft(myRoomsTrending(), [] as Source[]),
    genre ? soft(trending("genre", genre, 6), []) : Promise.resolve([]),
    soft(trending("all", null, 6), []),
  ]);
  src.push(...rooms);
  if (genre) src.push(trendSource(g, { kind: "trending", label: reasonLabel.trendGenre(genre) }, 1.3));
  src.push(trendSource(all, { kind: "trending", label: reasonLabel.trendCommunity() }, 1));
  return src;
}

async function suggest(me: Me, limit: number): Promise<Suggestions> {
  const fallback = async (): Promise<Suggestions> => ({
    picks: (await chart(0, limit * 2)).slice(0, limit).map((s) => ({ ...s, reason: POPULAR })), because: null, personal: false,
  });
  if (me.state !== "ready") return fallback();
  const hit = cache.get(me.id);
  if (hit) return hit;
  try {
    const st = await loadSettings(me.id);
    if (!st.suggest_personal) return fallback(); // Settings > Suggestions
    const taste = await loadTaste(me.id, st.suggest_spotify, st.suggest_searches);
    if (!artistWeights(taste).length && !taste.favGenres.length && !taste.searches?.length) return fallback();

    const sources = await sourcesFor(taste);
    // A chart for the first favourite genre keeps new accounts from seeing a thin rail.
    const gid = taste.favGenres[0] ? await deezerGenreId(taste.favGenres[0]) : null;
    if (gid != null) sources.push({ reason: { kind: "trending", label: reasonLabel.trendGenre(taste.favGenres[0]) }, weight: 0.8, songs: await chart(gid, 8) });

    const posted = taste.stories;
    const picks = buildPicks(sources, posted, { limit });
    if (!picks.length) return fallback();
    // "Because you posted <artist>" rail, kept from PR #17.
    const latest = taste.stories[0]?.artist;
    const near = latest ? await nearArtist(latest) : null;
    const because = near ? buildPicks([{ reason: { kind: "posted", label: reasonLabel.posted(latest!) }, weight: 1, songs: [...near.related, ...near.own] }], posted, { limit: 6, perKind: 6 }) : [];
    const out: Suggestions = { picks, because: because.length ? { artist: latest!, songs: because } : null, personal: true, relink: taste.spotify?.relink || undefined };
    cache.set(me.id, out);
    return out;
  } catch (e) {
    console.error("suggestions failed", e);
    return fallback();
  }
}

export type LabSuggestions = { pairs: { a: string; b: string; examples: Song[] }[]; hot: Pick[] };

/** Genre pairs to mix, with a few example songs the viewer has not posted. Throws on database errors. */
export async function loadLabSuggestions(me: Me): Promise<LabSuggestions> {
  const all = (await genreCounts()).map((g) => g.genre);
  let mine: string[] = [];
  let posted: Song[] = [];
  if (me.state === "ready") {
    const st = await loadSettings(me.id);
    const t = st.suggest_personal ? await loadTaste(me.id, st.suggest_spotify, st.suggest_searches).catch(() => null) : null;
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
  const hot = me.state === "ready"
    ? buildPicks(await Promise.all(names.slice(0, 3).map(async (g) => trendSource(await trending("genre", g, 5).catch(() => []), { kind: "trending", label: reasonLabel.trendGenre(g) }))), posted, { limit: 6, perKind: 6 })
    : [];
  return { hot, pairs: await Promise.all(pairs.map(async ([a, b]) => ({ a, b, examples: await Promise.all([...some(a), ...some(b)].map(fresh)) }))) };
}

/** Artists the viewer knows, each with the reason to show on Séance. Empty when signed out, switched off, or on any error. */
export async function tasteHints(me: Me): Promise<{ artist: string; label: string }[]> {
  if (me.state !== "ready") return [];
  try {
    const st = await loadSettings(me.id);
    if (!st.suggest_personal) return [];
    const t = await loadTaste(me.id, st.suggest_spotify, false);
    const out: { artist: string; label: string }[] = [];
    t.spotify?.artists.forEach((a) => out.push({ artist: a, label: reasonLabel.listen(a) }));
    artistWeights({ ...t, follows: [] }).slice(0, 8).forEach((w) => out.push({ artist: w.artist, label: w.weight >= 3 ? reasonLabel.posted(w.artist) : reasonLabel.likes() }));
    return out;
  } catch {
    return [];
  }
}
