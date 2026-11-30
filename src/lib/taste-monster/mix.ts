import type { Track } from "./score";

/** ~size songs: shared first, then alternate A, B. No duplicates. */
export function stitchMix<T extends Track>(a: T[], b: T[], size = 10): T[] {
  const inB = new Set(b.map((t) => t.id));
  const shared = a.filter((t) => inB.has(t.id));
  const sharedIds = new Set(shared.map((t) => t.id));
  const onlyA = a.filter((t) => !sharedIds.has(t.id));
  const onlyB = b.filter((t) => !sharedIds.has(t.id));
  const out: T[] = shared.slice(0, size);
  for (let i = 0; out.length < size && (i < onlyA.length || i < onlyB.length); i++) {
    if (i < onlyA.length) out.push(onlyA[i]);
    if (out.length < size && i < onlyB.length) out.push(onlyB[i]);
  }
  return out;
}

function top(values: string[]): string | null {
  const n = new Map<string, number>();
  for (const v of values) n.set(v, (n.get(v) ?? 0) + 1);
  return [...n.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}

/** "Afrobeats-Drill Chimera": top genre of each user (artists if no genres) + a creature by score. */
export function monsterName(a: Track[], b: Track[], score: number): string {
  const pick = (t: Track[]) =>
    top(t.flatMap((x) => (x.genre ? [x.genre] : []))) ?? top(t.map((x) => x.artist));
  const ga = pick(a);
  const gb = pick(b);
  const creature = score >= 60 ? "Behemoth" : score >= 30 ? "Chimera" : "Gremlin";
  const parts = [ga, gb].filter((x, i, all): x is string => !!x && all.findIndex((y) => y?.trim().toLowerCase() === x.trim().toLowerCase()) === i);
  return `${parts.length ? parts.join("-") : "Mystery"} ${creature}`;
}
