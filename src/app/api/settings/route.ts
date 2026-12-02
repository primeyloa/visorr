import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { forget } from "@/lib/spotify/api";
import { forgetPicks } from "@/lib/suggest/data";
import { cleanPatch, DEFAULT_SETTINGS, withDefaults } from "@/lib/settings/rules";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data, error } = await db.from("user_settings").select("*").eq("user_id", user.id).maybeSingle();
  if (error) {
    console.error("settings read failed", error.code);
    return NextResponse.json({ error: "Could not load" }, { status: 500 });
  }
  return NextResponse.json({ settings: withDefaults(data) });
}

// POST { clear: "searches" } deletes the saved search history.
// POST { <key>: boolean, ... } saves the keys sent. POST { reset: "suggestions" } restores the suggestion defaults.
export async function POST(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = await request.json().catch(() => null);

  let patch = cleanPatch(body);
  if (body?.reset === "suggestions") {
    patch = { suggest_personal: DEFAULT_SETTINGS.suggest_personal, suggest_spotify: DEFAULT_SETTINGS.suggest_spotify, suggest_searches: DEFAULT_SETTINGS.suggest_searches };
    forget(user.id); // drop the cached Spotify taste so the next load is fresh
  }
  if (body?.clear === "searches") {
    const { error } = await db.rpc("search_clear");
    if (error) {
      console.error("search_clear failed", error.code);
      return NextResponse.json({ error: "Could not clear. Try again." }, { status: 500 });
    }
    forgetPicks(user.id);
    if (!patch) return NextResponse.json({ ok: true });
  }
  if (!patch) return NextResponse.json({ error: "Nothing to save" }, { status: 400 });

  forgetPicks(user.id); // picks depend on these switches
  const { error } = await db.from("user_settings")
    .upsert({ user_id: user.id, ...patch, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    console.error("settings save failed", error.code);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
