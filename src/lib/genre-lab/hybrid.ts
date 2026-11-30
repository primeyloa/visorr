// Pure ranking for Genre Lab. No imports so it can be unit-tested with plain node.
export type GenreSong = { id: string; title: string; artist: string; genre?: string | null };

const norm = (s: string) => s.trim().toLowerCase();

/**
 * ~size songs from two ranked lists (best first): songs by artists present in both
 * lists come first (A, B alternating), then the rest alternate A, B. No duplicate ids.
 */
export function hybridList<T extends GenreSong>(a: T[], b: T[], size = 10): T[] {
  const artistsA = new Set(a.map((t) => norm(t.artist)));
  const artistsB = new Set(b.map((t) => norm(t.artist)));
  const both = (t: T) => artistsA.has(norm(t.artist)) && artistsB.has(norm(t.artist));
  const seen = new Set<string>();
  const out: T[] = [];
  const add = (t: T | undefined) => {
    if (t && out.length < size && !seen.has(t.id)) {
      seen.add(t.id);
      out.push(t);
    }
  };
  const alternate = (xs: T[], ys: T[]) => {
    for (let i = 0; i < Math.max(xs.length, ys.length); i++) {
      add(xs[i]);
      add(ys[i]);
    }
  };
  alternate(a.filter(both), b.filter(both));
  alternate(a, b);
  return out;
}

/** Distinct artists that appear in both lists (display name from list A). */
export function sharedArtists(a: GenreSong[], b: GenreSong[]): string[] {
  const inB = new Set(b.map((t) => norm(t.artist)));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of a) {
    const k = norm(t.artist);
    if (inB.has(k) && !seen.has(k)) {
      seen.add(k);
      out.push(t.artist);
    }
  }
  return out;
}

/** "Afrobeats-Drill Hybrid"; one name if both genres are the same. */
export function hybridName(ga: string, gb: string): string {
  const parts = [ga.trim(), gb.trim()].filter((x, i, all) => x && all.findIndex((y) => norm(y) === norm(x)) === i);
  return `${parts.length ? parts.join("-") : "Mystery"} Hybrid`;
}
