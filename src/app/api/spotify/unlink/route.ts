import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { forget } from "@/lib/spotify/api";

export const dynamic = "force-dynamic";

// POST only, so a link or image on another site cannot trigger it.
export async function POST() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { error } = await db.rpc("spotify_link_delete");
  if (error) {
    console.error("spotify unlink failed", error.code);
    return NextResponse.json({ error: "Could not unlink" }, { status: 500 });
  }
  forget(user.id);
  return NextResponse.json({ ok: true });
}
