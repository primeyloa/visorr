import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { spotifyResolve } from "@/lib/spotify/api";
import { cleanQuery, makeLimiter, searchUrl } from "@/lib/spotify/play";

export const dynamic = "force-dynamic";

const allow = makeLimiter(60, 60_000); // per user, or per "anon" bucket

/** Always answers 200 with an open.spotify.com url: the exact track when we can find it, else a Spotify search page. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const title = cleanQuery(sp.get("title"), 150);
  const artist = cleanQuery(sp.get("artist"), 150) ?? "";
  if (!title) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const fallback = { url: searchUrl(title, artist), id: null, exact: false };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !allow(user.id)) return NextResponse.json(fallback);
  try {
    const hit = await spotifyResolve(user.id, title, artist);
    return NextResponse.json(hit ? { url: hit.url, id: hit.id, exact: true } : fallback);
  } catch {
    return NextResponse.json(fallback);
  }
}
