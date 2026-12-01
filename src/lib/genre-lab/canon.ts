// One canonical genre name per family, so "Rap/Hip Hop" (Deezer) and "Rap" (seed) are one genre.
// Keep in sync with the update in supabase/migrations/0009_genre_backfill.sql.
const FAMILIES: Record<string, string[]> = {
  Rap: ["Rap", "Rap/Hip Hop", "Hip Hop", "Hip-Hop", "Hiphop"],
  "R&B": ["R&B", "RnB", "R&B/Soul", "Soul & R&B"],
  Electro: ["Electro", "Electronic", "Electronica"],
  Afrobeats: ["Afrobeats", "Afrobeat", "Afro Beats"],
};

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const BY_ALIAS = new Map<string, string>();
for (const [canon, names] of Object.entries(FAMILIES)) for (const n of names) BY_ALIAS.set(key(n), canon);

/** Canonical name for a genre. Unknown genres are only trimmed (spaces collapsed). null for blank. */
export function canonGenre(name: string | null | undefined): string | null {
  if (typeof name !== "string") return null;
  const t = name.trim().replace(/\s+/g, " ");
  if (!t) return null;
  return BY_ALIAS.get(key(t)) ?? t;
}

/** Every stored spelling that maps to this canonical name (for reading data not yet normalised). */
export function aliasesOf(name: string): string[] {
  const c = canonGenre(name);
  if (!c) return [];
  return FAMILIES[c] ?? [c];
}
