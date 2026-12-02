// Pure helpers for the shared SelectMenu. No imports, so plain node can test them.
export type Opt = { value: string; label: string; hint?: string; icon?: string; group?: string; keep?: boolean };
export type Group = { title: string; options: Opt[] };

/** Show the filter box from this many options up. */
export const SEARCH_AT = 8;

/** Group options by `group`, in order of first appearance. Options without a group form an untitled group. */
export function groupOptions(options: Opt[]): Group[] {
  const out: Group[] = [];
  for (const o of options) {
    const title = o.group ?? "";
    let g = out.find((x) => x.title === title);
    if (!g) out.push((g = { title, options: [] }));
    g.options.push(o);
  }
  return out;
}

/** Case-insensitive contains filter. Empty query keeps everything. Options with `keep` always stay. */
export function filterGroups(groups: Group[], q: string): Group[] {
  const t = q.trim().toLowerCase();
  if (!t) return groups;
  return groups
    .map((g) => ({ ...g, options: g.options.filter((o) => o.keep || o.label.toLowerCase().includes(t)) }))
    .filter((g) => g.options.length);
}

/** Next active index for a navigation key. Stays in range, no wrapping. Other keys leave it alone. */
export function moveIndex(at: number, key: string, count: number): number {
  if (count <= 0) return 0;
  const last = count - 1;
  if (key === "ArrowDown") return Math.min(last, at + 1);
  if (key === "ArrowUp") return Math.max(0, at - 1);
  if (key === "Home") return 0;
  if (key === "End") return last;
  if (key === "PageDown") return Math.min(last, at + 8);
  if (key === "PageUp") return Math.max(0, at - 8);
  return Math.min(last, Math.max(0, at));
}

/** Index of the next option (after `from`, wrapping) whose label starts with `typed`. -1 when none. */
export function typeahead(labels: string[], typed: string, from: number): number {
  const t = typed.toLowerCase();
  if (!t || !labels.length) return -1;
  for (let i = t.length > 1 ? 0 : 1; i <= labels.length; i++) {
    const j = (from + i) % labels.length;
    if (labels[j].toLowerCase().startsWith(t)) return j;
  }
  return -1;
}

/** Where to open the popover: below the button unless there is too little room and more above. */
export function placeBelow(spaceBelow: number, spaceAbove: number, need: number): boolean {
  return spaceBelow >= need || spaceBelow >= spaceAbove;
}
