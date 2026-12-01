import type { Kind } from "./constants";

type Counts = Partial<Record<Kind, number>>;

/** Result of tapping `kind` when the viewer's current reaction is `mine`. Same kind removes, other kind switches. */
export function applyReaction(counts: Counts, mine: Kind | null, kind: Kind): { counts: Counts; mine: Kind | null } {
  const next: Counts = { ...counts };
  if (mine) next[mine] = Math.max(0, (next[mine] ?? 1) - 1);
  const now = mine === kind ? null : kind;
  if (now) next[now] = (next[now] ?? 0) + 1;
  return { counts: next, mine: now };
}
