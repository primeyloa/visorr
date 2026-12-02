// Pure helpers to merge Deezer and Spotify search results. No imports, so plain node can test them.

export type Hit = {
  id: string; title: string; artist: string; album: string; art_url: string; preview_url: string;
  source: "Deezer" | "Spotify"; // where we found it first; every hit carries a Deezer id so it can be posted
  sources: ("Deezer" | "Spotify")[]; // every place that has it
};
export type SpHit = { name: string; artists: string };

/** title+artist key that ignores case, accents, brackets, "feat." tails and punctuation. */
export function matchKey(title: string, artist: string): string {
  const clean = (s: string) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, " ")
      .replace(/\b(feat|ft|featuring)\b.*$/, " ")
      .replace(/[^a-z0-9]+/g, " ").trim();
  return `${clean(title)}|${clean(artist.split(",")[0] ?? "")}`;
}

/** Tag Deezer hits and mark the ones Spotify also has. Returns the Spotify hits that Deezer's list did not contain. */
export function tagAndSplit(deezer: Omit<Hit, "source" | "sources">[], sp: SpHit[]): { hits: Hit[]; extra: SpHit[] } {
  const keys = new Map(deezer.map((d, i) => [matchKey(d.title, d.artist), i]));
  const both = new Set<number>();
  const extra: SpHit[] = [];
  const seen = new Set<string>();
  for (const s of sp) {
    const k = matchKey(s.name, s.artists);
    if (seen.has(k)) continue;
    seen.add(k);
    const i = keys.get(k);
    if (i === undefined) extra.push(s);
    else both.add(i);
  }
  const hits = deezer.map<Hit>((d, i) => ({ ...d, source: "Deezer", sources: both.has(i) ? ["Deezer", "Spotify"] : ["Deezer"] }));
  return { hits, extra };
}

/** Add Deezer matches that were found for Spotify-only hits. Skips ones already listed (by Deezer id or title+artist). */
export function addResolved(hits: Hit[], resolved: Omit<Hit, "source" | "sources">[], max = 20): Hit[] {
  const ids = new Set(hits.map((h) => h.id));
  const keys = new Set(hits.map((h) => matchKey(h.title, h.artist)));
  const out = [...hits];
  for (const r of resolved) {
    const k = matchKey(r.title, r.artist);
    if (ids.has(r.id) || keys.has(k) || out.length >= max) continue;
    ids.add(r.id);
    keys.add(k);
    out.push({ ...r, source: "Spotify", sources: ["Spotify"] });
  }
  return out;
}
