import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { spotifySearch } from "@/lib/spotify/api";
import { cleanQuery, isKind, makeLimiter } from "@/lib/spotify/play";

export const dynamic = "force-dynamic";

const allow = makeLimiter(30, 60_000); // per user, per instance

export async function GET(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const q = cleanQuery(sp.get("q"));
  const type = sp.get("type") ?? "track";
  if (!q || !isKind(type)) return NextResponse.json({ error: "Bad search" }, { status: 400 });
  if (!allow(user.id)) return NextResponse.json({ error: "Slow down a little" }, { status: 429 });
  const r = await spotifySearch(user.id, type, q);
  if (r.ok) return NextResponse.json({ items: r.items });
  if (r.status === 404) return NextResponse.json({ error: "Spotify is not linked", linked: false }, { status: 409 });
  return NextResponse.json({ error: "Spotify did not answer. Try again." }, { status: r.status });
}
