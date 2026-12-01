import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";

export const alt = "Song on Visorr";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

type Row = { username: string | null; title: string; artist: string; art_url: string | null };

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let rows: Row[] = [];
  if (/^\d{1,12}$/.test(id)) {
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    const { data, error } = await anon.rpc("song_stories", { p_song_id: id });
    if (error) console.error("song_stories failed (og)", id, error);
    else rows = (data ?? []) as Row[];
  }
  const song = rows[0];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "linear-gradient(135deg,#2a1456,#0b0b10 70%)", color: "#f1f0f7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#a78bfa", fontWeight: 800 }}>Visorr</div>
        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          {song?.art_url && <img src={song.art_url} width={300} height={300} alt="" style={{ borderRadius: 24 }} />}
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 72, fontWeight: 800, lineHeight: 1.05 }}>{song ? song.title : "Song on Visorr"}</div>
            <div style={{ display: "flex", fontSize: 40, opacity: 0.8, marginTop: 12 }}>{song ? song.artist : ""}</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 30, opacity: 0.8 }}>
          {song ? `${rows.length} ${rows.length === 1 ? "Story" : "Stories"}${song.username ? ` · latest by @${song.username}` : ""}` : "Show off your taste."}
        </div>
      </div>
    ),
    size,
  );
}
