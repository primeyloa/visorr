import { canonGenre } from "./canon";

/** Deezer track -> album -> first genre name. null on any failure; never blocks a post. */
export async function deezerGenre(trackId: string): Promise<string | null> {
  if (!/^\d+$/.test(trackId)) return null;
  try {
    const t = await (await fetch(`https://api.deezer.com/track/${trackId}`, { signal: AbortSignal.timeout(4000) })).json();
    const albumId = t?.album?.id;
    if (!albumId) return null;
    const a = await (await fetch(`https://api.deezer.com/album/${albumId}`, { signal: AbortSignal.timeout(4000) })).json();
    const name = a?.genres?.data?.[0]?.name;
    return canonGenre(typeof name === "string" ? name.slice(0, 60) : null);
  } catch {
    return null;
  }
}
