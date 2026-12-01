import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { USERNAME_RE } from "@/lib/profile/constants";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!USERNAME_RE.test(username) || typeof body?.follow !== "boolean") {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const { data: target, error: e1 } = await supabase.from("profiles").select("id").eq("username", username.toLowerCase()).maybeSingle();
  if (e1) {
    console.error("follow lookup failed", e1);
    return NextResponse.json({ error: "Could not follow" }, { status: 500 });
  }
  if (!target) return NextResponse.json({ error: "No such user" }, { status: 404 });
  if (target.id === user.id) return NextResponse.json({ error: "You cannot follow yourself" }, { status: 400 });

  const { error } = body.follow
    ? await supabase.from("follows").upsert({ follower_id: user.id, followee_id: target.id }, { onConflict: "follower_id,followee_id", ignoreDuplicates: true })
    : await supabase.from("follows").delete().eq("follower_id", user.id).eq("followee_id", target.id);
  if (error) {
    console.error("follow change failed", error);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
  return NextResponse.json({ following: body.follow });
}
