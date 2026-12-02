import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { linkState, spotifySearch } from "@/lib/spotify/api";
import { makeLimiter } from "@/lib/spotify/play";
import { addResolved, tagAndSplit, type SpHit } from "@/lib/search/merge";

export const dynamic = "force-dynamic";

type DeezerTrack = {
  id: number;
  title: string;
  preview: string;
  artist: { name: string };
  album: { title: string; cover_medium: string };
};

const toHit = (t: DeezerTrack) => ({
  id: String(t.id),
  title: t.title,
  artist: t.artist.name,
  album: t.album.title,
  art_url: t.album.cover_medium,
  preview_url: t.preview,
});

const allowSpotify = makeLimiter(20, 60_000); // per user, per instance. Over the limit: Deezer only.

/** Deezer match for a Spotify-only hit, so it can be posted with a Deezer id. null on any failure. */
async function resolveOnDeezer(h: SpHit) {
  try {
    const artist = (h.artists.split(",")[0] ?? "").replace(/"/g, "");
    const q = `artist:"${artist}" track:"${h.name.replace(/"/g, "")}"`;
    const r = await fetch(`https://api.deezer.com/search?limit=1&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return null;
    const t = ((await r.json()) as { data?: DeezerTrack[] }).data?.[0];
    return t?.id && t.artist?.name && t.album ? toHit(t) : null;
  } catch {
    return null;
  }
}

/** Spotify hits for a signed-in, linked user. [] when signed out, not linked, limited, slow or failing. */
async function spotifyHits(q: string): Promise<SpHit[]> {
  try {
    const db = await createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return [];
    // Save the search for picks (the database function checks the user's switch). Best effort.
    void db.rpc("search_record", { p_q: q }).then(({ error }) => { if (error) console.error("search_record failed", error.code); });
    if (!allowSpotify(user.id)) return [];
    const st = await linkState();
    if (!st.linked) return [];
    const r = await spotifySearch(user.id, "track", q);
    return r.ok ? r.items.map((i) => ({ name: i.name, artists: i.artists })) : [];
  } catch (e) {
    console.error("spotify search failed", e);
    return [];
  }
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length > 100) return NextResponse.json({ results: [] });
  const [res, sp] = await Promise.all([
    fetch(`https://api.deezer.com/search?limit=15&q=${encodeURIComponent(q)}`),
    spotifyHits(q),
  ]);
  if (!res.ok) return NextResponse.json({ error: "Deezer failed" }, { status: 502 });
  const data = (await res.json()) as { data?: DeezerTrack[] };
  const { hits, extra } = tagAndSplit((data.data ?? []).map(toHit), sp);
  const found = await Promise.all(extra.slice(0, 5).map(resolveOnDeezer));
  const results = addResolved(hits, found.filter((x): x is NonNullable<typeof x> => !!x));
  return NextResponse.json({ results, spotify: sp.length > 0 });
}
