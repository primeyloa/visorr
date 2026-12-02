// Pure reason engine for picks. No imports, so plain node can test it.
// A pick is a song plus the reason we show under it ("Because you listen to X").

import type { Song } from "./rank";

export type ReasonKind = "posted" | "listen" | "likes" | "follows" | "searches" | "trending";
export type Reason = { kind: ReasonKind; label: string };
export type Pick = Song & { reason: Reason };

/** One group of songs that share a reason. `weight` is how much we trust it; songs are best first. */
export type Source = { reason: Reason; weight: number; songs: Song[] };

const norm = (s: string) => s.trim().toLowerCase();
export const songKey = (s: Pick | Song) => `${norm(s.title)}|${norm(s.artist)}`;

export const reasonLabel = {
  posted: (artist: string) => `Because you posted ${artist}`,
  listen: (artist: string) => `Because you listen to ${artist}`,
  likes: () => "Based on your likes",
  follows: (name: string) => `Because you follow ${name}`,
  searches: (q: string) => `Because you searched ${q}`,
  trendRoom: (room: string) => `Trending in ${room}`,
  trendGenre: (genre: string) => `Hot in Genre Lab: ${genre}`,
  trendCommunity: () => "Popular this week in the community",
} as const;

/** Merge sources into one ranked, de-duplicated rail.
 *  - songs the user already posted are dropped (by id, and by title+artist under another id)
 *  - a song in several sources keeps its best score and that source's reason
 *  - at most `perArtist` per artist and `perKind` per reason kind, so one signal cannot fill the rail;
 *    if that leaves the rail short, the rest is filled from what was skipped (artist cap still holds) */
export function buildPicks(sources: Source[], posted: Song[], opts: { limit?: number; perArtist?: number; perKind?: number } = {}): Pick[] {
  const { limit = 8, perArtist = 2, perKind = 3 } = opts;
  const ids = new Set(posted.map((s) => s.id));
  const keys = new Set(posted.map(songKey));
  const best = new Map<string, { s: Pick; score: number }>();
  for (const src of sources) {
    src.songs.forEach((s, i) => {
      if (!s?.id || !s.title || !s.artist || ids.has(s.id) || keys.has(songKey(s))) return;
      const score = src.weight / (1 + i * 0.15);
      const k = songKey(s);
      const cur = best.get(k);
      if (!cur || score > cur.score) best.set(k, { s: { ...s, reason: src.reason }, score });
    });
  }
  const sorted = [...best.values()].sort((a, b) => b.score - a.score || a.s.id.localeCompare(b.s.id)).map((x) => x.s);
  const byArtist = new Map<string, number>();
  const byKind = new Map<ReasonKind, number>();
  const out: Pick[] = [];
  const skipped: Pick[] = [];
  const take = (s: Pick) => {
    out.push(s);
    byArtist.set(norm(s.artist), (byArtist.get(norm(s.artist)) ?? 0) + 1);
    byKind.set(s.reason.kind, (byKind.get(s.reason.kind) ?? 0) + 1);
  };
  for (const s of sorted) {
    if (out.length >= limit) break;
    if ((byArtist.get(norm(s.artist)) ?? 0) >= perArtist) continue;
    if ((byKind.get(s.reason.kind) ?? 0) >= perKind) { skipped.push(s); continue; }
    take(s);
  }
  for (const s of skipped) {
    if (out.length >= limit) break;
    if ((byArtist.get(norm(s.artist)) ?? 0) >= perArtist) continue;
    take(s);
  }
  return out;
}

/** Clean a search for saving: no control characters, one space between words, 2..100 characters.
 *  null when it is not worth saving (too short, too long, or just a link). */
export function cleanSearch(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const q = v.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  if (q.length < 2 || q.length > 100 || /^https?:\/\//i.test(q)) return null;
  return q;
}

/** Recent searches, newest first: unique (ignoring case), at most `n`. */
export function recentTerms(list: string[], n = 3): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const q = cleanSearch(raw);
    if (!q || seen.has(norm(q))) continue;
    seen.add(norm(q));
    out.push(q);
    if (out.length >= n) break;
  }
  return out;
}

/** Trending rows (a score per song) into one Source. Zero or negative scores are dropped. */
export function trendSource(rows: (Song & { score: number })[], reason: Reason, weight = 1.2): Source {
  return { reason, weight, songs: rows.filter((r) => r.score > 0).sort((a, b) => b.score - a.score).map((r) => { const song: Song & { score?: number } = { ...r }; delete song.score; return song; }) };
}

/** Rank Séance spirits by taste: songs by an artist the user knows move up, ties keep the old order.
 *  Returns the same objects with an optional `why` label for the first matching artist. */
export function tasteRank<T extends { artist: string }>(items: T[], liked: { artist: string; label: string }[]): (T & { why?: string })[] {
  const by = new Map(liked.map((l) => [norm(l.artist), l.label]));
  return items
    .map((it, i) => ({ it, i, why: by.get(norm(it.artist)) }))
    .sort((a, b) => Number(!!b.why) - Number(!!a.why) || a.i - b.i)
    .map(({ it, why }) => (why ? { ...it, why } : it));
}
