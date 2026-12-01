export type DnaBar = { genre: string; count: number; pct: number };

/** Top genres (default 5) from a list of song genres. Nulls and blanks are skipped.
 *  Ties sort by name so the result is stable. pct is of the songs that have a genre. */
export function dnaBars(genres: (string | null | undefined)[], top = 5): DnaBar[] {
  const counts = new Map<string, number>();
  for (const g of genres) {
    const k = g?.trim();
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map(([genre, count]) => ({ genre, count, pct: Math.round((count / total) * 100) }));
}

export function dnaName(bars: DnaBar[]): string {
  if (!bars.length) return "Taste still loading";
  const [a, b] = bars;
  if (!b) return `Pure ${a.genre} head`;
  if (a.pct >= 50) return `${a.genre}-leaning listener`;
  return `${a.genre}-${b.genre} blender`;
}
