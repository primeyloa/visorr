// Pure chart helpers. No imports so they can be unit-tested with plain node.
export type Trend = { kind: "new" | "up" | "down" | "same"; by: number };

/** rank 1 is the best. prevRank null means it was not in the earlier window. */
export function trend(rank: number, prevRank: number | null): Trend {
  if (prevRank == null) return { kind: "new", by: 0 };
  if (prevRank > rank) return { kind: "up", by: prevRank - rank };
  if (prevRank < rank) return { kind: "down", by: rank - prevRank };
  return { kind: "same", by: 0 };
}

/** Accepts only a real calendar day like 2026-12-01, else null. */
export function parseDay(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}
