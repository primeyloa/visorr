import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_COMMENT, UUID } from "@/lib/social/constants";
import { viewerIsAdmin } from "@/lib/admin/server";

type Row = { id: string; parent_id: string | null; user_id: string; body: string; created_at: string };

export async function GET(request: NextRequest) {
  const storyId = request.nextUrl.searchParams.get("story_id") ?? "";
  if (!UUID.test(storyId)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { data, error } = await supabase.from("comments").select("id, parent_id, user_id, body, created_at")
    .eq("story_id", storyId).order("created_at", { ascending: true }).limit(200).overrideTypes<Row[], { merge: false }>();
  if (error) {
    console.error("comments load failed", error);
    return NextResponse.json({ error: "Could not load comments" }, { status: 500 });
  }
  const uids = [...new Set(data.map((c) => c.user_id))];
  const names = new Map<string, { username: string; color: string }>();
  if (uids.length) {
    const { data: ps } = await supabase.from("profiles").select("id, username, color").in("id", uids);
    ps?.forEach((p) => p.username && names.set(p.id, { username: p.username, color: p.color }));
  }
  return NextResponse.json({
    admin: await viewerIsAdmin(supabase, user.id),
    comments: data.map((c) => ({
      id: c.id, parent_id: c.parent_id, body: c.body, created_at: c.created_at, mine: c.user_id === user.id,
      username: names.get(c.user_id)?.username ?? "someone", color: names.get(c.user_id)?.color ?? "#a78bfa",
    })),
  });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const text = typeof body?.body === "string" ? body.body.trim() : "";
  const parent = body?.parent_id ?? null;
  if (typeof body?.story_id !== "string" || !UUID.test(body.story_id) || (parent !== null && (typeof parent !== "string" || !UUID.test(parent)))) {
    return NextResponse.json({ error: "Bad comment" }, { status: 400 });
  }
  if (!text) return NextResponse.json({ error: "Write something first" }, { status: 400 });
  if (text.length > MAX_COMMENT) return NextResponse.json({ error: `Max ${MAX_COMMENT} characters` }, { status: 400 });

  const { data, error } = await supabase.from("comments")
    .insert({ story_id: body.story_id, user_id: user.id, parent_id: parent, body: text })
    .select("id, created_at").single();
  if (error) {
    if (error.code === "P0002") return NextResponse.json({ error: "Slow down, one comment every 5 seconds" }, { status: 429 });
    if (error.code === "P0001") return NextResponse.json({ error: "You can only reply to a top comment" }, { status: 400 });
    if (error.code === "23503") return NextResponse.json({ error: "Story not found" }, { status: 404 });
    console.error("comment save failed", error);
    return NextResponse.json({ error: "Could not post" }, { status: 500 });
  }
  return NextResponse.json({ id: data.id, created_at: data.created_at });
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  // Admin may remove any comment (RLS "comments delete admin"); everyone else only their own.
  let q = supabase.from("comments").delete().eq("id", id);
  if (!(await viewerIsAdmin(supabase, user.id))) q = q.eq("user_id", user.id);
  const { data, error } = await q.select("id");
  if (error) {
    console.error("comment delete failed", error);
    return NextResponse.json({ error: "Could not delete" }, { status: 500 });
  }
  if (!data?.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
