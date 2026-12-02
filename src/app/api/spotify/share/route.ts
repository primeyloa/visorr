import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { spotifySnapshot } from "@/lib/spotify/api";

export const dynamic = "force-dynamic";

// POST { action: "on" | "refresh" } reads the caller's top artists and tracks from Spotify and saves the snapshot.
// POST { action: "off" | "remove" } deletes it. Only the signed-in caller's own row is touched (auth.uid() in SQL).
export async function POST(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const action = (await request.json().catch(() => null))?.action;

  if (action === "off" || action === "remove") {
    const { error } = await db.rpc("shared_taste_delete");
    if (error) {
      console.error("shared taste delete failed", error.code);
      return NextResponse.json({ error: "Could not remove. Try again." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }
  if (action !== "on" && action !== "refresh") return NextResponse.json({ error: "Unknown action" }, { status: 400 });

  const snap = await spotifySnapshot(user.id, true);
  if (!snap) return NextResponse.json({ error: "Could not read your Spotify. Check that it is linked, then try again." }, { status: 502 });
  const { error } = await db.rpc("shared_taste_save", { p_data: snap });
  if (error) {
    console.error("shared taste save failed", error.code);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
