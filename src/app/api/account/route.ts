import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deleteConfirmed } from "@/lib/settings/rules";
import { forget } from "@/lib/spotify/api";

export const dynamic = "force-dynamic";

// DELETE { confirm } removes the caller's content through delete_my_content() and signs them out.
// It uses the user's own session only: no service key. The auth user record stays until the owner removes it.
export async function DELETE(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const { data: prof } = await db.from("profiles").select("username").eq("id", user.id).maybeSingle();
  if (!deleteConfirmed(body?.confirm, prof?.username ?? "")) {
    return NextResponse.json({ error: "Type DELETE to confirm" }, { status: 400 });
  }
  const { error } = await db.rpc("delete_my_content");
  if (error) {
    if (/admin_account/.test(error.message)) return NextResponse.json({ error: "The admin account cannot be deleted here. Ask the owner." }, { status: 403 });
    console.error("delete_my_content failed", error.code);
    return NextResponse.json({ error: "Could not delete. Try again." }, { status: 500 });
  }
  forget(user.id);
  await db.auth.signOut();
  return NextResponse.json({ ok: true });
}
