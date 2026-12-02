// Pure ranking for song suggestions. No imports, so plain node can test it.

export type Song = {
  id: string; title: string; artist: string;
  art_url: string | null; preview_url: string | null; genre?: string | null;
};

/** What we know about a person's taste. Each list is newest first. */
export type Taste = {
  stories: Song[]; // songs they posted
  liked: Song[]; // songs on stories they reacted to
  follows: Song[]; // songs posted by people they follow
  favGenres: string[]; // picked at /welcome
  // Extra signals for the reason engine. Absent in older callers.
  followed?: { name: string; songs: Song[] }[]; // who they follow, with that person's songs
  searches?: string[]; // recent in-app searches, newest first (empty when the switch is off)
  spotify?: { artists: string[]; recent: string[]; relink: boolean } | null; // top artists, recently played artists
};

const norm = (s: string) => s.trim().toLowerCase();
const songKey = (s: Song) => `${norm(s.title)}|${norm(s.artist)}`;

/** Artists by weight: own posts 3, reactions 2, follows 1. Newer songs count a bit more.
 *  Ties sort by name so the result is stable. */
export function artistWeights(t: Taste): { artist: string; weight: number }[] {
  const w = new Map<string, { artist: string; weight: number }>();
  const add = (list: Song[], base: number) =>
    list.forEach((s, i) => {
      const k = norm(s.artist);
      if (!k) return;
      const cur = w.get(k) ?? { artist: s.artist, weight: 0 };
      cur.weight += base / (1 + i * 0.05);
      w.set(k, cur);
    });
  add(t.stories, 3);
  add(t.liked, 2);
  add(t.follows, 1);
  return [...w.values()].sort((a, b) => b.weight - a.weight || a.artist.localeCompare(b.artist));
}

export type Group = { weight: number; songs: Song[] };

/** Turn weighted groups of songs into one ranked, de-duplicated list.
 *  Songs in `posted` are dropped, and the same title+artist under another id counts as a repeat.
 *  At most `perArtist` songs of one artist. A song that is in several groups keeps its best score. */
export function pickForYou(groups: Group[], posted: Song[], limit = 6, perArtist = 2): Song[] {
  const ids = new Set(posted.map((s) => s.id));
  const keys = new Set(posted.map(songKey));
  const best = new Map<string, { s: Song; score: number }>();
  for (const g of groups) {
    g.songs.forEach((s, i) => {
      if (ids.has(s.id) || keys.has(songKey(s))) return;
      const score = g.weight / (1 + i * 0.15);
      const k = songKey(s);
      const cur = best.get(k);
      if (!cur || score > cur.score) best.set(k, { s, score });
    });
  }
  const sorted = [...best.values()].sort((a, b) => b.score - a.score || a.s.id.localeCompare(b.s.id));
  const count = new Map<string, number>();
  const out: Song[] = [];
  for (const { s } of sorted) {
    const a = norm(s.artist);
    if ((count.get(a) ?? 0) >= perArtist) continue;
    count.set(a, (count.get(a) ?? 0) + 1);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

/** Genre pairs worth mixing. `mine` is the user's genres, best first; `all` is every genre the app has,
 *  most popular first. Neighbours in `mine` pair up, then the top genre pairs with the most popular
 *  genre it has not met. Only names found in `all` are used (so the lab link always works). */
export function genrePairs(mine: string[], all: string[], limit = 3): [string, string][] {
  const byLower = new Map(all.map((g) => [norm(g), g]));
  const own = [...new Set(mine.map((g) => byLower.get(norm(g))).filter((g): g is string => !!g))];
  const pool = own.length ? own : all.slice(0, 3);
  const seen = new Set<string>();
  const out: [string, string][] = [];
  const push = (a: string, b: string) => {
    if (a === b) return;
    const k = [a, b].sort().join("|");
    if (seen.has(k) || out.length >= limit) return;
    seen.add(k);
    out.push([a, b]);
  };
  for (let i = 0; i + 1 < pool.length; i++) push(pool[i], pool[i + 1]);
  if (pool.length > 2) push(pool[0], pool[2]);
  const stranger = all.find((g) => !pool.includes(g));
  if (stranger && pool[0]) push(pool[0], stranger);
  if (stranger && pool[1]) push(pool[1], stranger);
  return out;
}

/** Songs `theirs` has that `mine` has not posted, best first: same artist or genre as mine ranks higher. */
export function sharableSongs(mine: Song[], theirs: Song[], limit = 6): Song[] {
  const have = new Set(mine.map((s) => s.id));
  const haveKeys = new Set(mine.map(songKey));
  const artists = new Set(mine.map((s) => norm(s.artist)));
  const genres = new Set(mine.map((s) => norm(s.genre ?? "")).filter(Boolean));
  const seen = new Set<string>();
  return theirs
    .filter((s) => !have.has(s.id) && !haveKeys.has(songKey(s)) && !seen.has(songKey(s)) && seen.add(songKey(s)))
    .map((s, i) => ({ s, i, score: (artists.has(norm(s.artist)) ? 2 : 0) + (genres.has(norm(s.genre ?? "")) ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.s);
}
