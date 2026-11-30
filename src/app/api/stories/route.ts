import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deezerGenre } from "@/lib/genre-lab/deezer-genre";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { song, note } = await request.json();
  if (!song?.id || !song.title || !song.artist) {
    return NextResponse.json({ error: "Bad song" }, { status: 400 });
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

  const { error } = await supabase.from("stories").insert({
    user_id: user.id,
    song_id: String(song.id),
    note: note ? String(note).slice(0, 280) : null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
