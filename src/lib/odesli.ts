export type ListenLinks = { spotify?: string; apple?: string; youtube?: string; page?: string };

const ok = (u: unknown) => (typeof u === "string" && /^https:\/\//.test(u) ? u : undefined);

/**
 * Listen links for a Deezer track via Odesli. Cached 24h by Next's fetch cache.
 * Fails soft: any error, timeout or odd answer returns null and the page hides the links.
 * shortcut: no retry or in-memory limiter. Odesli free is about 10 req/min; the 24h cache keeps us under it, add a queue if charts start fanning out.
 */
export async function listenLinks(deezerId: string): Promise<ListenLinks | null> {
  if (!/^\d{1,12}$/.test(deezerId)) return null;
  try {
    const url = `https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(`https://www.deezer.com/track/${deezerId}`)}`;
    const res = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const d = await res.json();
    const p = d?.linksByPlatform ?? {};
    const links: ListenLinks = { spotify: ok(p.spotify?.url), apple: ok(p.appleMusic?.url), youtube: ok(p.youtube?.url), page: ok(d?.pageUrl) };
    return links.spotify || links.apple || links.youtube || links.page ? links : null;
  } catch (e) {
    console.error("odesli failed", deezerId, e);
    return null;
  }
}
