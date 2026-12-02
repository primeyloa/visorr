import { createClient } from "@/lib/supabase/server";
import { bestMatch, mapItems, type Item, type Kind } from "./play";
import { shapeSnapshot, isEmpty, type Snapshot } from "./share";
import { mapTop, redirectUri, type SpArtist, type SpTaste, type SpTrack } from "./pure";

// Server only. Needs SPOTIFY_CLIENT_ID. PKCE needs no client secret.
export function config(): { clientId: string; redirect: string } | null {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  return clientId ? { clientId, redirect: redirectUri(process.env.NEXT_PUBLIC_SITE_URL) } : null;
}

const T = 4000; // ms per Spotify call
const TOKEN_URL = "https://accounts.spotify.com/api/token";

type Tokens = { access_token: string; refresh_token?: string; expires_in?: number };

async function tokenCall(body: Record<string, string>): Promise<Tokens | null> {
  try {
    const r = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body),
      signal: AbortSignal.timeout(T),
      cache: "no-store",
    });
    return r.ok ? ((await r.json()) as Tokens) : null;
  } catch {
    return null;
  }
}

export const exchangeCode = (code: string, verifier: string) => {
  const c = config();
  return c ? tokenCall({ grant_type: "authorization_code", code, redirect_uri: c.redirect, client_id: c.clientId, code_verifier: verifier }) : Promise.resolve(null);
};

/** "ok" with the profile, "notallowed" for a user outside the dev-mode allowlist (403), else "error". */
export async function whoAmI(access: string): Promise<{ id: string; name: string } | "notallowed" | "error"> {
  try {
    const r = await fetch("https://api.spotify.com/v1/me", { headers: { authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(T), cache: "no-store" });
    if (r.status === 403) return "notallowed";
    if (!r.ok) return "error";
    const j = (await r.json()) as { id?: string; display_name?: string | null };
    return j.id ? { id: j.id, name: j.display_name || j.id } : "error";
  } catch {
    return "error";
  }
}

// Small per-instance caches. They only save calls; a cold start just refetches.
const access = new Map<string, { token: string; until: number }>();
const top = new Map<string, { at: number; v: SpTaste | null }>();
const TOP_TTL = 6 * 60 * 60 * 1000; // taste changes slowly; fetched lazily, never per page view
const trim = (m: Map<string, unknown>) => { if (m.size > 200) m.delete(m.keys().next().value!); };

async function accessFor(userId: string): Promise<string | null> {
  const hit = access.get(userId);
  if (hit && hit.until > Date.now()) return hit.token;
  const c = config();
  if (!c) return null;
  const db = await createClient();
  const { data } = await db.rpc("spotify_link_token");
  if (typeof data !== "string" || !data) return null;
  const t = await tokenCall({ grant_type: "refresh_token", refresh_token: data, client_id: c.clientId });
  if (!t?.access_token) return null;
  // Spotify may rotate the refresh token. Keep the new one.
  if (t.refresh_token && t.refresh_token !== data) await db.rpc("spotify_link_save", { p_refresh: t.refresh_token, p_spotify_id: null, p_name: null });
  access.set(userId, { token: t.access_token, until: Date.now() + Math.max(60, (t.expires_in ?? 3600) - 120) * 1000 });
  trim(access);
  return t.access_token;
}

async function list<R>(token: string, kind: "artists" | "tracks", limit: number, range = "medium_term"): Promise<R[]> {
  const r = await fetch(`https://api.spotify.com/v1/me/top/${kind}?time_range=${range}&limit=${limit}`, {
    headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(T), cache: "no-store",
  });
  if (!r.ok) throw new Error(`spotify ${kind} ${r.status}`);
  return ((await r.json()) as { items?: R[] }).items ?? [];
}

/** Recently played tracks. null when Spotify says 403 (the link was made before that scope existed). Other failures give []. */
async function recentlyPlayed(token: string): Promise<SpTrack[] | null> {
  try {
    const r = await fetch("https://api.spotify.com/v1/me/player/recently-played?limit=30", {
      headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(T), cache: "no-store",
    });
    if (r.status === 403) return null;
    if (!r.ok) return [];
    return ((await r.json()) as { items?: { track?: SpTrack }[] }).items?.map((i) => i.track).filter((x): x is SpTrack => !!x) ?? [];
  } catch {
    return [];
  }
}

/** The signed-in user's top artists and tracks. null when not linked, not set up, or Spotify fails. Never throws. */
export async function spotifyTop(userId: string): Promise<SpTaste | null> {
  const hit = top.get(userId);
  if (hit && Date.now() - hit.at < TOP_TTL) return hit.v;
  let v: SpTaste | null = null;
  try {
    const token = await accessFor(userId);
    if (token) {
      const [a, t, r] = await Promise.all([list<SpArtist>(token, "artists", 30), list<SpTrack>(token, "tracks", 30), recentlyPlayed(token)]);
      v = mapTop(a, t, r);
    }
  } catch (e) {
    console.error("spotify top failed", e);
    access.delete(userId);
  }
  top.set(userId, { at: Date.now(), v });
  trim(top);
  return v;
}

const snaps = new Map<string, { at: number; v: Snapshot | null }>();

/** Top artists, tracks and genres for sharing and for the private card. Long term first, short term when that is empty. null when not linked or Spotify fails. Never throws. */
export async function spotifySnapshot(userId: string, fresh = false): Promise<Snapshot | null> {
  const hit = snaps.get(userId);
  if (!fresh && hit && Date.now() - hit.at < TOP_TTL) return hit.v;
  let v: Snapshot | null = null;
  try {
    const token = await accessFor(userId);
    if (token) {
      for (const range of ["long_term", "short_term"]) {
        const [a, t] = await Promise.all([list<never>(token, "artists", 30, range), list<never>(token, "tracks", 10, range)]);
        const s = shapeSnapshot(a, t);
        if (!isEmpty(s)) { v = s; break; }
      }
    }
  } catch (e) {
    console.error("spotify snapshot failed", e);
    access.delete(userId);
    return null; // do not cache a failure
  }
  snaps.set(userId, { at: Date.now(), v });
  trim(snaps);
  return v;
}

export function forget(userId: string) {
  access.delete(userId);
  top.delete(userId);
  snaps.delete(userId);
}

export type LinkState = { setup: boolean; linked: boolean; name: string | null };

/** Boolean plus display name only. Never the token. */
export async function linkState(): Promise<LinkState> {
  if (!config()) return { setup: false, linked: false, name: null };
  try {
    const db = await createClient();
    const { data } = await db.rpc("spotify_link_status");
    const row = (data as { linked: boolean; display_name: string }[] | null)?.[0];
    return { setup: true, linked: !!row?.linked, name: row?.display_name ?? null };
  } catch {
    return { setup: true, linked: false, name: null };
  }
}

export type Found = { ok: true; items: Item[] } | { ok: false; status: 401 | 404 | 429 | 502 };

async function spGet(userId: string, path: string): Promise<{ status: number; json: unknown } | null> {
  const token = await accessFor(userId);
  if (!token) return null;
  try {
    const r = await fetch(`https://api.spotify.com/v1/${path}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(T), cache: "no-store" });
    if (r.status === 401) access.delete(userId);
    return { status: r.status, json: r.ok ? await r.json() : null };
  } catch {
    return { status: 0, json: null };
  }
}

const fail = (r: { status: number } | null): Found => ({ ok: false, status: !r ? 404 : r.status === 429 ? 429 : 502 });

/** Search one kind. 404 here means "not linked". The token never leaves this file. */
export async function spotifySearch(userId: string, kind: Kind, q: string): Promise<Found> {
  const r = await spGet(userId, `search?type=${kind}&limit=10&q=${encodeURIComponent(q)}`);
  if (!r || r.status !== 200) return fail(r);
  const box = (r.json as Record<string, { items?: unknown[] }>)[`${kind}s`];
  return { ok: true, items: mapItems(kind, box?.items as never) };
}

/** Tracks inside an album or playlist (first 50). */
export async function spotifyTracks(userId: string, kind: "album" | "playlist", id: string): Promise<Found> {
  const r = await spGet(userId, kind === "album" ? `albums/${id}/tracks?limit=50` : `playlists/${id}/tracks?limit=50&fields=items(track(id,name,artists(name),album(images)))`);
  if (!r || r.status !== 200) return fail(r);
  const raw = ((r.json as { items?: unknown[] }).items ?? []).map((x) => (kind === "playlist" ? (x as { track?: unknown })?.track : x));
  return { ok: true, items: mapItems("track", raw as never) };
}

const resolved = new Map<string, { at: number; v: Item | null }>();

/** Best Spotify track for a Deezer song. null when not linked, no match, or Spotify fails. */
export async function spotifyResolve(userId: string, title: string, artist: string): Promise<Item | null> {
  const key = `${title}|${artist}`.toLowerCase();
  const hit = resolved.get(key);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.v;
  const r = await spGet(userId, `search?type=track&limit=5&q=${encodeURIComponent(`track:${title} artist:${artist}`)}`);
  if (!r) return null; // not linked: do not cache
  const v = r.status === 200 ? bestMatch(mapItems("track", (r.json as { tracks?: { items?: unknown[] } }).tracks?.items as never), title) : null;
  if (r.status === 200) { resolved.set(key, { at: Date.now(), v }); trim(resolved); }
  return v;
}
