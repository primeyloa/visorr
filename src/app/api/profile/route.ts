import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { COLORS, GENRES, USERNAME_RE } from "@/lib/profile/constants";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!USERNAME_RE.test(username)) {
    return NextResponse.json({ error: "Use 3 to 20 letters, numbers or _" }, { status: 400 });
  }
  const color = COLORS.includes(body?.color) ? body.color : COLORS[0];
  const genres: string[] = Array.isArray(body?.fav_genres)
    ? [...new Set<string>(body.fav_genres)].filter((g) => GENRES.includes(g)).slice(0, 5)
    : [];

  // First setup only: a user who already has a username cannot rename.
  const { data: cur, error: readError } = await supabase.from("profiles").select("username").eq("id", user.id).maybeSingle();
  if (readError) {
    console.error("profile read failed", readError);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
  if (cur?.username) return NextResponse.json({ error: "Your username is already set" }, { status: 409 });

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, username, color, fav_genres: genres }, { onConflict: "id" });
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "That name is taken" }, { status: 409 });
    console.error("profile save failed", error);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, username });
}
