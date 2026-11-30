import { NextResponse, type NextRequest } from "next/server";

type DeezerTrack = {
  id: number;
  title: string;
  preview: string;
  artist: { name: string };
  album: { title: string; cover_medium: string };
};

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length > 100) return NextResponse.json({ results: [] });
  const res = await fetch(`https://api.deezer.com/search?limit=15&q=${encodeURIComponent(q)}`);
  if (!res.ok) return NextResponse.json({ error: "Deezer failed" }, { status: 502 });
  const data = (await res.json()) as { data?: DeezerTrack[] };
  const results = (data.data ?? []).map((t) => ({
    id: String(t.id),
    title: t.title,
    artist: t.artist.name,
    album: t.album.title,
    art_url: t.album.cover_medium,
    preview_url: t.preview,
  }));
  return NextResponse.json({ results });
}
