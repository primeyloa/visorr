import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanRoomName, cleanRoomSlug, roomError } from "@/lib/rooms/rules";

// GET: the rooms the signed-in user belongs to (for the "Post into a room" selector). Signed out: [].
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ rooms: [] });
  const { data, error } = await supabase.rpc("my_rooms");
  if (error) {
    console.error("my_rooms failed", error);
    return NextResponse.json({ rooms: [] });
  }
  return NextResponse.json({ rooms: data ?? [] });
}

// POST { action: "create" | "join" | "leave" | "delete", slug, name? }.
// The database functions enforce the rules (one new room per UTC day, creator-only delete); this route
// validates input first and turns their error codes into plain messages.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Log in first" }, { status: 401 });

  let body: { action?: unknown; slug?: unknown; name?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const slug = cleanRoomSlug(body.slug);
  if (!slug) return NextResponse.json({ error: "Address must be 3-30 letters, numbers or dashes" }, { status: 400 });

  let result;
  switch (body.action) {
    case "create": {
      const name = cleanRoomName(body.name);
      if (!name) return NextResponse.json({ error: "Name must be 3-40 characters" }, { status: 400 });
      result = await supabase.rpc("create_room", { p_slug: slug, p_name: name });
      break;
    }
    case "join": result = await supabase.rpc("join_room", { p_slug: slug }); break;
    case "leave": result = await supabase.rpc("leave_room", { p_slug: slug }); break;
    case "delete": result = await supabase.rpc("delete_room", { p_slug: slug }); break;
    default: return NextResponse.json({ error: "Bad action" }, { status: 400 });
  }
  if (result.error) {
    const e = roomError(result.error.message);
    if (e.status === 500) console.error("rooms action failed", body.action, result.error);
    return NextResponse.json({ error: e.error }, { status: e.status });
  }
  return NextResponse.json({ ok: true, slug });
}
