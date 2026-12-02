// Pure Spotify helpers. No imports, so plain node can test them.

// Both are read-only. "user-read-recently-played" was added for smart picks; links made before it need a re-link.
export const SCOPE = "user-top-read user-read-recently-played";
export const COOKIE = "spotify_pkce";

type Img = { url?: string };
export type SpArtist = { id: string; name: string; genres?: string[]; images?: Img[] };
export type SpTrack = { id: string; name: string; artists?: { name: string }[]; album?: { images?: Img[] } };
export type SpSong = { id: string; title: string; artist: string; art_url: string | null; preview_url: null; genre: string | null };
export type SpTaste = {
  songs: SpSong[]; // feeds suggestions
  genres: string[]; // artist genres, one entry per artist genre, best artist first
  artists: { name: string; img: string | null }[];
  tracks: { title: string; artist: string; img: string | null }[];
  recent: SpSong[]; // recently played tracks, newest first
  relink: boolean; // true when Spotify refused recently-played (the link predates that scope)
};

/** Redirect URI Spotify must have on file. Local hosts always map to http://127.0.0.1:<port>
 *  (Spotify rejects "localhost"). Anything else uses the site URL's origin. */
export function redirectUri(siteUrl: string | undefined): string {
  let u: URL;
  try {
    u = new URL(siteUrl || "http://127.0.0.1:3000");
  } catch {
    u = new URL("http://127.0.0.1:3000");
  }
  const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
  const base = local ? `http://127.0.0.1:${u.port || "3000"}` : u.origin;
  return `${base}/api/spotify/callback`;
}

export const siteBase = (siteUrl: string | undefined) => redirectUri(siteUrl).replace("/api/spotify/callback", "");

/** Cookie value is "<state>.<verifier>". Both are url-safe, so no dot inside either. */
export function packCookie(state: string, verifier: string): string {
  return `${state}.${verifier}`;
}

/** Returns the verifier when the returned state matches the cookie's state, else null. */
export function checkState(cookie: string | undefined, returned: string | null | undefined): string | null {
  if (!cookie || !returned) return null;
  const [state, verifier, extra] = cookie.split(".");
  if (!state || !verifier || extra !== undefined || state.length !== returned.length) return null;
  let diff = 0;
  for (let i = 0; i < state.length; i++) diff |= state.charCodeAt(i) ^ returned.charCodeAt(i);
  return diff === 0 ? verifier : null;
}

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function randomToken(bytes = 32): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function challengeFor(verifier: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(d));
}

export type Notice = { tone: "ok" | "bad"; text: string };
const NOTICES: Record<string, Notice> = {
  ok: { tone: "ok", text: "Spotify linked." },
  unlinked: { tone: "ok", text: "Spotify unlinked." },
  denied: { tone: "bad", text: "Spotify linking was cancelled." },
  notallowed: { tone: "bad", text: "This Spotify account is not on the demo's allowed list yet. Ask the owner to add it, then try again." },
  unset: { tone: "bad", text: "Spotify not set up yet." },
  error: { tone: "bad", text: "Could not link Spotify. Try again." },
};
export const notice = (code: string | null | undefined): Notice | null => (code && NOTICES[code]) || null;

const img = (l?: Img[]) => l?.find((i) => i.url)?.url ?? null;

/** Spotify's top artists and tracks into our shapes. Skips malformed rows. */
export function mapTop(artists: SpArtist[] = [], tracks: SpTrack[] = [], recent: SpTrack[] | null = []): SpTaste {
  const A = artists.filter((a) => a?.id && a.name);
  const T = tracks.filter((t) => t?.id && t.name && t.artists?.[0]?.name);
  const genreOf = new Map(A.map((a) => [a.name.toLowerCase(), a.genres?.[0] ?? null]));
  const songs: SpSong[] = [
    ...A.map((a) => ({ id: `spa:${a.id}`, title: a.name, artist: a.name, art_url: img(a.images), preview_url: null, genre: a.genres?.[0] ?? null })),
    ...T.map((t) => ({
      id: `sp:${t.id}`, title: t.name, artist: t.artists![0].name, art_url: img(t.album?.images), preview_url: null,
      genre: genreOf.get(t.artists![0].name.toLowerCase()) ?? null,
    })),
  ];
  return {
    songs,
    recent: (recent ?? []).filter((t) => t?.id && t.name && t.artists?.[0]?.name).map((t) => ({
      id: `sp:${t.id}`, title: t.name, artist: t.artists![0].name, art_url: img(t.album?.images), preview_url: null,
      genre: genreOf.get(t.artists![0].name.toLowerCase()) ?? null,
    })),
    relink: recent === null,
    genres: A.flatMap((a) => (a.genres ?? []).slice(0, 2)),
    artists: A.slice(0, 8).map((a) => ({ name: a.name, img: img(a.images) })),
    tracks: T.slice(0, 8).map((t) => ({ title: t.name, artist: t.artists![0].name, img: img(t.album?.images) })),
  };
}
