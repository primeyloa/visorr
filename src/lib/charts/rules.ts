// Pure rules mirrored by supabase/migrations/0014_fixes.sql. No imports so plain node can test them.

/** Weekly charts count at most this many Stories per user per song (and per user per artist). Keep equal to the SQL. */
export const CHART_USER_CAP = 3;

/** Plays for one song: each user's count is capped, then summed. */
export function cappedPlays(perUserCounts: number[], cap: number = CHART_USER_CAP): number {
  return perUserCounts.reduce((sum, c) => sum + Math.min(Math.max(c, 0), cap), 0);
}

/** 1-based day of the year for a UTC day like 2026-12-02. */
export function dayOfYear(day: string): number {
  const d = new Date(`${day}T00:00:00Z`);
  return Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000);
}

/** Which base prompt (0-based, in day order) answers a day with no prompt row: day-of-year modulo count. */
export function rotatedPromptIndex(day: string, count: number): number {
  return count > 0 ? dayOfYear(day) % count : -1;
}
