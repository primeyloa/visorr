export const RENAME_DAYS = 14;
const DAY_MS = 86_400_000;

export type RenameStatus = { allowed: true } | { allowed: false; nextAt: Date };

/**
 * One username change per 14 days. The first set (no current username) is free and does not count.
 * `changedAt` is profiles.username_changed_at: null until the first real change.
 */
export function renameStatus(currentUsername: string | null | undefined, changedAt: string | Date | null | undefined, now: Date = new Date(), isAdmin = false): RenameStatus {
  if (isAdmin || !currentUsername || !changedAt) return { allowed: true };
  const nextAt = new Date(new Date(changedAt).getTime() + RENAME_DAYS * DAY_MS);
  return now.getTime() >= nextAt.getTime() ? { allowed: true } : { allowed: false, nextAt };
}

/** "5 Dec 2026", in UTC so the server and the browser agree. */
export function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
