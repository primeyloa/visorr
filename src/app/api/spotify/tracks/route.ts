import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { spotifyTracks } from "@/lib/spotify/api";
import { makeLimiter, parseId } from "@/lib/spotify/play";

export const dynamic = "force-dynamic";

const allow = makeLimiter(30, 60_000);

export async function GET(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const kind = sp.get("type");
  const id = parseId(sp.get("id"));
  if ((kind !== "album" && kind !== "playlist") || !id) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (!allow(user.id)) return NextResponse.json({ error: "Slow down a little" }, { status: 429 });
  const r = await spotifyTracks(user.id, kind, id);
  if (r.ok) return NextResponse.json({ items: r.items });
  if (r.status === 404) return NextResponse.json({ error: "Spotify is not linked", linked: false }, { status: 409 });
  return NextResponse.json({ error: "Could not list the tracks" }, { status: r.status });
}
