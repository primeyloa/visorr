// Pure helpers for the shareable Spotify taste snapshot. No imports, so plain node can test them.
// Only names, ids, image urls, rank and genres are kept. Never history, account ids, emails or tokens.

export const MAX_ARTISTS = 10;
export const MAX_TRACKS = 10;
export const MAX_GENRES = 8;
export const STALE_DAYS = 30;

export type ShArtist = { id: string; name: string; img: string | null; rank: number };
export type ShTrack = { id: string; title: string; artist: string; img: string | null; rank: number };
export type Snapshot = { artists: ShArtist[]; tracks: ShTrack[]; genres: string[] };

type Img = { url?: string };
type RawArtist = { id?: string; name?: string; genres?: string[]; images?: Img[] };
type RawTrack = { id?: string; name?: string; artists?: { name?: string }[]; album?: { images?: Img[] } };

const ID = /^[A-Za-z0-9]{10,32}$/;
const text = (s: unknown, n = 120) => (typeof s === "string" ? s.trim().slice(0, n) : "");
/** Only Spotify image hosts over https, bounded length. Anything else becomes null. */
export const safeImg = (u: unknown): string | null =>
  typeof u === "string" && u.length <= 300 && /^https:\/\/(i\.scdn\.co|mosaic\.scdn\.co|[a-z0-9-]+\.spotifycdn\.com)\/[^\s"'<>]*$/.test(u) ? u : null;
const firstImg = (l?: Img[]) => (Array.isArray(l) ? safeImg(l.find((i) => i?.url)?.url) : null);

/** Spotify's lists into a capped snapshot. Skips malformed rows. Genres are counted over every artist given, most common first. */
export function shapeSnapshot(artists: RawArtist[] = [], tracks: RawTrack[] = []): Snapshot {
  const A = (Array.isArray(artists) ? artists : []).filter((a) => a && ID.test(a.id ?? "") && text(a.name));
  const T = (Array.isArray(tracks) ? tracks : []).filter((t) => t && ID.test(t.id ?? "") && text(t.name) && text(t.artists?.[0]?.name));
  const count = new Map<string, number>();
  for (const a of A) for (const g of Array.isArray(a.genres) ? a.genres : []) {
    const k = text(g, 40).toLowerCase();
    if (k) count.set(k, (count.get(k) ?? 0) + 1);
  }
  // Stable sort keeps first-seen (better artist) order on ties.
  const genres = [...count.entries()].sort((x, y) => y[1] - x[1]).slice(0, MAX_GENRES).map(([g]) => g);
  return {
    artists: A.slice(0, MAX_ARTISTS).map((a, i) => ({ id: a.id!, name: text(a.name), img: firstImg(a.images), rank: i + 1 })),
    tracks: T.slice(0, MAX_TRACKS).map((t, i) => ({ id: t.id!, title: text(t.name), artist: text(t.artists![0].name), img: firstImg(t.album?.images), rank: i + 1 })),
    genres,
  };
}

export const isEmpty = (s: Snapshot) => !s.artists.length && !s.tracks.length;

/** Re-validate what the database returned before showing it. Bad data gives null. */
export function readSnapshot(raw: unknown): Snapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { artists?: RawArtistOut[]; tracks?: RawTrackOut[]; genres?: unknown };
  type RawArtistOut = { id?: string; name?: string; img?: unknown };
  type RawTrackOut = { id?: string; title?: string; artist?: string; img?: unknown };
  const artists = (Array.isArray(r.artists) ? r.artists : [])
    .filter((a) => a && ID.test(a.id ?? "") && text(a.name))
    .slice(0, MAX_ARTISTS).map((a, i) => ({ id: a.id!, name: text(a.name), img: safeImg(a.img), rank: i + 1 }));
  const tracks = (Array.isArray(r.tracks) ? r.tracks : [])
    .filter((t) => t && ID.test(t.id ?? "") && text(t.title) && text(t.artist))
    .slice(0, MAX_TRACKS).map((t, i) => ({ id: t.id!, title: text(t.title), artist: text(t.artist), img: safeImg(t.img), rank: i + 1 }));
  const genres = (Array.isArray(r.genres) ? r.genres : []).map((g) => text(g, 40)).filter(Boolean).slice(0, MAX_GENRES);
  const s = { artists, tracks, genres };
  return isEmpty(s) ? null : s;
}

/** Whole days since the snapshot was saved. */
export function ageDays(updatedAt: string | Date, now: number = Date.now()): number {
  const t = new Date(updatedAt).getTime();
  return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / 86_400_000)) : 0;
}

export const isStale = (updatedAt: string | Date, now?: number) => ageDays(updatedAt, now) > STALE_DAYS;

/** "2 Dec 2026", fixed locale and zone so server and browser agree. */
export function asOf(updatedAt: string | Date): string {
  const d = new Date(updatedAt);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
