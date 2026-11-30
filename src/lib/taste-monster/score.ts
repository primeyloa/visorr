// Pure taste math. No imports so it can be unit-tested with plain node.
export type Track = { id: string; title: string; artist: string; genre?: string | null };

const WEIGHTS = { songs: 0.5, artists: 0.3, genres: 0.2 };

const norm = (s: string) => s.trim().toLowerCase();

function jaccard(a: Set<string>, b: Set<string>): number | null {
  const union = new Set([...a, ...b]);
  if (union.size === 0) return null; // nothing to compare
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / union.size;
}

/** Weighted Jaccard over songs, artists and genres. 0-100 integer.
 *  A dimension with no data on either side (e.g. no genres) is dropped and
 *  the remaining weights are renormalised. */
export function tasteScore(a: Track[], b: Track[]): number {
  const sets = (t: Track[]) => ({
    songs: new Set(t.map((x) => x.id)),
    artists: new Set(t.map((x) => norm(x.artist))),
    genres: new Set(t.flatMap((x) => (x.genre ? [norm(x.genre)] : []))),
  });
  const A = sets(a);
  const B = sets(b);
  let total = 0;
  let weight = 0;
  for (const k of ["songs", "artists", "genres"] as const) {
    const j = jaccard(A[k], B[k]);
    if (j === null) continue;
    total += WEIGHTS[k] * j;
    weight += WEIGHTS[k];
  }
  return weight === 0 ? 0 : Math.round((total / weight) * 100);
}
