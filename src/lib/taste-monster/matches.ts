// Pure ranking. The scorer is passed in so this file has no value imports and runs under plain node.
import type { Track } from "./score";

export type Candidate = { username: string; songs: Track[] };
export type Match = { username: string; score: number };

/** Best users for `mine`, highest score first (ties: name). Users with score 0 are dropped. */
export function rankMatches(
  score: (a: Track[], b: Track[]) => number,
  mine: Track[],
  candidates: Candidate[],
  limit = 5,
): Match[] {
  if (!mine.length) return [];
  return candidates
    .filter((c) => c.songs.length > 0)
    .map((c) => ({ username: c.username, score: score(mine, c.songs) }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || a.username.localeCompare(b.username))
    .slice(0, limit);
}
