import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { KINDS, UUID } from "@/lib/social/constants";

// Same kind again removes it. A different kind switches it. RLS: only your own row.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const storyId = body?.story_id;
  const kind = body?.kind;
  if (typeof storyId !== "string" || !UUID.test(storyId) || !(KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ error: "Bad reaction" }, { status: 400 });
  }

  const { data: cur, error: e1 } = await supabase.from("reactions").select("kind").eq("story_id", storyId).eq("user_id", user.id).maybeSingle();
  if (e1) {
    console.error("reaction read failed", e1);
    return NextResponse.json({ error: "Could not react" }, { status: 500 });
  }
  if (cur?.kind === kind) {
    const { error } = await supabase.from("reactions").delete().eq("story_id", storyId).eq("user_id", user.id);
    if (error) {
      console.error("reaction delete failed", error);
      return NextResponse.json({ error: "Could not react" }, { status: 500 });
    }
    return NextResponse.json({ mine: null });
  }
  const { error } = await supabase.from("reactions").upsert({ story_id: storyId, user_id: user.id, kind }, { onConflict: "story_id,user_id" });
  if (error) {
    if (error.code === "23503") return NextResponse.json({ error: "Story not found" }, { status: 404 });
    console.error("reaction save failed", error);
    return NextResponse.json({ error: "Could not react" }, { status: 500 });
  }
  return NextResponse.json({ mine: kind });
}
