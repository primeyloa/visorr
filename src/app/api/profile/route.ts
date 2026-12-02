import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { COLORS, GENRES, USERNAME_RE } from "@/lib/profile/constants";
import { formatDate, renameStatus } from "@/lib/profile/rename";
import { viewerIsAdmin } from "@/lib/admin/server";

const waitMsg = (d: Date) => `You can change your name again on ${formatDate(d)}`;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!USERNAME_RE.test(username)) {
    return NextResponse.json({ error: "Use 3 to 20 letters, numbers or _" }, { status: 400 });
  }
  const color = COLORS.includes(body?.color) ? body.color : null;
  const genres: string[] | null = Array.isArray(body?.fav_genres)
    ? [...new Set<string>(body.fav_genres)].filter((g) => GENRES.includes(g)).slice(0, 5)
    : null;

  // bio: optional, trimmed, max 160 characters, no control characters. "" clears it.
  const bio: string | null = typeof body?.bio === "string" && !/[\u0000-\u001f\u007f]/.test(body.bio) && body.bio.trim().length <= 160 ? body.bio.trim() : null;

  const { data: cur, error: readError } = await supabase
    .from("profiles").select("username, username_changed_at").eq("id", user.id).maybeSingle();
  if (readError) {
    console.error("profile read failed", readError);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }

  // Existing username: a rename is allowed once per 14 days (the database trigger enforces it too).
  // Fields that were not sent are left alone.
  if (cur?.username) {
    const renaming = username !== cur.username;
    if (renaming) {
      const st = renameStatus(cur.username, cur.username_changed_at, new Date(), await viewerIsAdmin(supabase));
      if (!st.allowed) return NextResponse.json({ error: waitMsg(st.nextAt), next_change_at: st.nextAt.toISOString() }, { status: 429 });
    }
    const patch: Record<string, unknown> = {};
    if (renaming) patch.username = username;
    if (color) patch.color = color;
    if (genres) patch.fav_genres = genres;
    if (bio !== null) patch.bio = bio === "" ? null : bio;
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
      if (error) {
        if (error.code === "23505") return NextResponse.json({ error: "That name is taken" }, { status: 409 });
        if (error.code === "P0003") return NextResponse.json({ error: error.message }, { status: 429 });
        console.error("profile update failed", error);
        return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
      }
    }
    return NextResponse.json({ ok: true, username });
  }

  // First setup (free, does not count as a change).
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, username, color: color ?? COLORS[0], fav_genres: genres ?? [] }, { onConflict: "id" });
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "That name is taken" }, { status: 409 });
    console.error("profile save failed", error);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, username });
}
