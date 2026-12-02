import { createClient } from "@/lib/supabase/server";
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
const TOP_TTL = 10 * 60 * 1000;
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

async function list<R>(token: string, kind: "artists" | "tracks", limit: number): Promise<R[]> {
  const r = await fetch(`https://api.spotify.com/v1/me/top/${kind}?time_range=medium_term&limit=${limit}`, {
    headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(T), cache: "no-store",
  });
  if (!r.ok) throw new Error(`spotify ${kind} ${r.status}`);
  return ((await r.json()) as { items?: R[] }).items ?? [];
}

/** The signed-in user's top artists and tracks. null when not linked, not set up, or Spotify fails. Never throws. */
export async function spotifyTop(userId: string): Promise<SpTaste | null> {
  const hit = top.get(userId);
  if (hit && Date.now() - hit.at < TOP_TTL) return hit.v;
  let v: SpTaste | null = null;
  try {
    const token = await accessFor(userId);
    if (token) {
      const [a, t] = await Promise.all([list<SpArtist>(token, "artists", 30), list<SpTrack>(token, "tracks", 30)]);
      v = mapTop(a, t);
    }
  } catch (e) {
    console.error("spotify top failed", e);
    access.delete(userId);
  }
  top.set(userId, { at: Date.now(), v });
  trim(top);
  return v;
}

export function forget(userId: string) {
  access.delete(userId);
  top.delete(userId);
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
