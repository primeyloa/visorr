import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Polled by the bell. Own numbers only (the RPC reads auth.uid()).
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data, error } = await supabase.rpc("notifications_unread_count");
  if (error) {
    console.error("notifications_unread_count failed", error);
    return NextResponse.json({ error: "Could not load" }, { status: 500 });
  }
  return NextResponse.json({ unread: Number(data) || 0 }, { headers: { "Cache-Control": "no-store" } });
}

// Mark everything read.
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { error } = await supabase.rpc("notifications_mark_read");
  if (error) {
    console.error("notifications_mark_read failed", error);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
  return NextResponse.json({ unread: 0 });
}
