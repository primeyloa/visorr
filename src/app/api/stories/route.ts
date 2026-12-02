import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deezerGenre } from "@/lib/genre-lab/deezer-genre";
import { parseDay } from "@/lib/charts/trend";
import { cleanRoomSlug } from "@/lib/rooms/rules";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { song, note, memo_path, prompt_day, room_slug } = await request.json();
  if (!song?.id || !song.title || !song.artist) {
    return NextResponse.json({ error: "Bad song" }, { status: 400 });
  }
  let memoPath: string | null = null;
  if (memo_path != null) {
    // memo files live under <user id>/ (Storage RLS enforces the same on upload)
    if (typeof memo_path !== "string" || !/^[0-9a-f-]{36}\/[\w.-]{1,80}$/i.test(memo_path) || !memo_path.startsWith(`${user.id}/`)) {
      return NextResponse.json({ error: "Bad memo" }, { status: 400 });
    }
    memoPath = memo_path;
  }
  // Optional: this Story answers a daily prompt. Absent means a normal Story (unchanged path).
  let promptDay: string | null = null;
  if (prompt_day != null) {
    promptDay = parseDay(prompt_day);
    if (!promptDay || promptDay > new Date().toISOString().slice(0, 10)) {
      return NextResponse.json({ error: "Bad prompt" }, { status: 400 });
    }
  }
  // Optional: post into a room. Absent means a normal Story (unchanged path). RLS also requires membership.
  let roomId: string | null = null;
  if (room_slug != null) {
    const slug = cleanRoomSlug(room_slug);
    if (!slug) return NextResponse.json({ error: "Bad room" }, { status: 400 });
    const { data: rid, error: ridError } = await supabase.rpc("room_resolve", { p_slug: slug });
    if (ridError) {
      console.error("room_resolve failed", ridError);
      return NextResponse.json({ error: "Could not check the room" }, { status: 500 });
    }
    if (!rid) return NextResponse.json({ error: "No such room" }, { status: 404 });
    roomId = rid as string;
  }
  const genre = await deezerGenre(String(song.id)); // server-side; null if Deezer fails
  const { error: songError } = await supabase.from("songs").upsert(
    {
      id: String(song.id),
      title: String(song.title),
      artist: String(song.artist),
      album: song.album ?? null,
      art_url: song.art_url ?? null,
      preview_url: song.preview_url ?? null,
      genre,
    },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (songError) return NextResponse.json({ error: songError.message }, { status: 500 });
  // Old songs were stored without a genre and the upsert above skips existing rows.
  // The RPC fills the genre only while it is still null, so it never overwrites. Best effort.
  if (genre) {
    const { error: fillError } = await supabase.rpc("fill_song_genre", { p_song_id: String(song.id), p_genre: genre });
    if (fillError) console.error("fill_song_genre failed", fillError);
  }

  const { error } = await supabase.from("stories").insert({
    user_id: user.id,
    song_id: String(song.id),
    note: note ? String(note).slice(0, 280) : null,
    memo_path: memoPath,
    ...(promptDay ? { prompt_day: promptDay } : {}),
    ...(roomId ? { room_id: roomId } : {}),
  });
  // RLS: a room Story needs membership.
  if (error?.code === "42501" && roomId) return NextResponse.json({ error: "Join the room before posting into it" }, { status: 403 });
  if (error?.code === "23503" && promptDay) return NextResponse.json({ error: "That prompt is not available" }, { status: 400 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
