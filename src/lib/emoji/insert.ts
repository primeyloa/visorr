// Pure caret insert. No imports, so plain node can test it.
// Lengths are UTF-16 units, the same count as the input's maxLength.

/** Put `ins` over the selection. Returns null when it would pass `max`. */
export function insertAtCaret(value: string, start: number | null, end: number | null, ins: string, max?: number): { value: string; caret: number } | null {
  const s = Math.min(Math.max(start ?? value.length, 0), value.length);
  const e = Math.min(Math.max(end ?? s, s), value.length);
  const next = value.slice(0, s) + ins + value.slice(e);
  if (max !== undefined && next.length > max) return null;
  return { value: next, caret: s + ins.length };
}

/** Newest first, no repeats, capped. */
export function pushRecent(list: string[], e: string, cap = 16): string[] {
  return [e, ...list.filter((x) => x !== e)].slice(0, cap);
}
