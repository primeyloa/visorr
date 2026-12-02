import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { viewerIsAdmin } from "@/lib/admin/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// RLS ("stories delete own") lets a user delete only their own rows; the eq on user_id is a second guard.
// An admin may delete any Story ("stories delete admin").
export async function DELETE(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let q = supabase.from("stories").delete().eq("id", id);
  if (!(await viewerIsAdmin(supabase, user.id))) q = q.eq("user_id", user.id);
  const { data, error } = await q.select("id");
  if (error) {
    console.error("story delete failed", error);
    return NextResponse.json({ error: "Could not delete" }, { status: 500 });
  }
  if (!data?.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
