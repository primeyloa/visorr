// Pure ranking for Séance. No imports so it can be unit-tested with plain node.
export type Candidate = {
  song_id: string;
  title: string;
  artist: string;
  art_url: string | null;
  preview_url: string | null;
  first_username: string | null;
  first_color: string | null;
  first_at: string;
  last_at: string;
  story_count: number;
  reaction_count: number;
};
export type Revived = Candidate & { slept_days: number; label: string };

export const MIN_SLEEP_DAYS = 14;
export const MAX_PER_ARTIST = 2;
const DAY = 86_400_000;

export const daysBetween = (from: string, now: Date) =>
  Math.max(0, Math.floor((now.getTime() - new Date(from).getTime()) / DAY));

/** Human sleep time: "5 days", "3 weeks", "4 months", "2 years". */
export function sleepLabel(days: number): string {
  const n = (v: number, u: string) => `${v} ${u}${v === 1 ? "" : "s"}`;
  if (days < 14) return n(Math.max(days, 1), "day");
  if (days < 60) return n(Math.floor(days / 7), "week");
  if (days < 730) return n(Math.floor(days / 30), "month");
  return n(Math.floor(days / 365), "year");
}

/**
 * Forgotten = nothing posted or reacted to for `minDays`. Score = days asleep,
 * minus 10 per reaction (a loved song sleeps less deeply), plus a small bonus for
 * a song that was posted only once. Max 2 per artist, `size` songs, no repeat ids.
 */
export function rankForgotten(rows: Candidate[], now: Date, size = 10, minDays = MIN_SLEEP_DAYS): Revived[] {
  const seen = new Set<string>();
  const scored = rows
    .map((r) => ({ ...r, slept_days: daysBetween(r.last_at, now) }))
    .filter((r) => r.slept_days >= minDays && !seen.has(r.song_id) && seen.add(r.song_id))
    .map((r) => ({ r, score: r.slept_days - 10 * r.reaction_count + (r.story_count <= 1 ? 5 : 0) }))
    .sort((a, b) => b.score - a.score || a.r.song_id.localeCompare(b.r.song_id));
  const perArtist = new Map<string, number>();
  const out: Revived[] = [];
  for (const { r } of scored) {
    const k = r.artist.trim().toLowerCase();
    if ((perArtist.get(k) ?? 0) >= MAX_PER_ARTIST) continue;
    perArtist.set(k, (perArtist.get(k) ?? 0) + 1);
    out.push({ ...r, label: sleepLabel(r.slept_days) });
    if (out.length >= size) break;
  }
  return out;
}
