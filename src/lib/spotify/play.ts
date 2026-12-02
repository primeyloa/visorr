// Pure helpers for Spotify search, ids and links. No imports, so plain node can test them.

export const KINDS = ["track", "album", "playlist"] as const;
export type Kind = (typeof KINDS)[number];

export const isKind = (v: unknown): v is Kind => typeof v === "string" && (KINDS as readonly string[]).includes(v);

/** Trimmed query, 1..100 chars, no control characters. null when unusable. */
export function cleanQuery(v: unknown, max = 100): string | null {
  if (typeof v !== "string") return null;
  const q = v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return q.length >= 1 && q.length <= max ? q : null;
}

/** Spotify ids are 22 base62 characters. */
export const parseId = (v: unknown): string | null => (typeof v === "string" && /^[0-9A-Za-z]{22}$/.test(v) ? v : null);

export const openUrl = (kind: Kind, id: string) => `https://open.spotify.com/${kind}/${id}`;
export const embedUrl = (kind: Kind, id: string) => `https://open.spotify.com/embed/${kind}/${id}`;
export const uriOf = (kind: Kind, id: string) => `spotify:${kind}:${id}`;
export const searchUrl = (title: string, artist: string) =>
  `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`.trim().slice(0, 150))}`;

/** True only for an https open.spotify.com link. Used before any link is rendered. */
export function isSpotifyUrl(u: unknown): u is string {
  if (typeof u !== "string") return false;
  try {
    const p = new URL(u);
    return p.protocol === "https:" && p.hostname === "open.spotify.com" && !p.username && !p.password;
  } catch {
    return false;
  }
}

export type Item = { id: string; kind: Kind; name: string; artists: string; image: string | null; uri: string; url: string };

type Img = { url?: string };
type Raw = { id?: string; name?: string; artists?: { name?: string }[]; owner?: { display_name?: string }; images?: Img[]; album?: { images?: Img[] } } | null;

const smallImg = (l?: Img[]) => {
  const pick = l?.filter((i) => i?.url).at(-2) ?? l?.find((i) => i?.url); // second smallest is ~300px
  return pick?.url?.startsWith("https://") ? pick.url : null;
};

/** One Spotify object into the only fields we return. null when malformed. */
export function mapItem(kind: Kind, r: Raw): Item | null {
  const id = parseId(r?.id);
  if (!r || !id || !r.name) return null;
  const artists = kind === "playlist" ? r.owner?.display_name ?? "" : (r.artists ?? []).map((a) => a?.name).filter(Boolean).join(", ");
  return { id, kind, name: String(r.name).slice(0, 200), artists: artists.slice(0, 200), image: smallImg(kind === "track" ? r.album?.images : r.images), uri: uriOf(kind, id), url: openUrl(kind, id) };
}

export const mapItems = (kind: Kind, list: Raw[] | undefined | null): Item[] =>
  (list ?? []).map((r) => mapItem(kind, r)).filter((x): x is Item => !!x);

/** Pick the best track for a Deezer song: first result whose title matches loosely, else the first. */
export function bestMatch(items: Item[], title: string): Item | null {
  const t = title.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, "").trim();
  return items.find((i) => i.name.toLowerCase().includes(t)) ?? items[0] ?? null;
}

/** Page-link the "Post this song" button uses: opens /search with the box filled in. */
export const postUrl = (name: string, artists: string) => `/search?q=${encodeURIComponent(`${name} ${artists.split(",")[0] ?? ""}`.trim().slice(0, 100))}`;

/** Tiny in-memory cache with a TTL and a size cap. */
export function makeCache<V>(ttlMs: number, max = 300) {
  const m = new Map<string, { at: number; v: V }>();
  return {
    get(k: string, now = Date.now()): V | undefined {
      const h = m.get(k);
      if (!h) return undefined;
      if (now - h.at > ttlMs) { m.delete(k); return undefined; }
      return h.v;
    },
    set(k: string, v: V, now = Date.now()) {
      if (m.size >= max) m.delete(m.keys().next().value!);
      m.set(k, { at: now, v });
    },
  };
}

/** Per-key limiter: at most `n` hits per `windowMs`. */
export function makeLimiter(n: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length >= n) { hits.set(key, list); return false; }
    list.push(now);
    hits.set(key, list);
    if (hits.size > 500) hits.delete(hits.keys().next().value!);
    return true;
  };
}
