import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { USERNAME_RE } from "@/lib/profile/data";
import { loadShared } from "@/lib/spotify/shared";

export const alt = "Spotify taste on Visorr";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

// Same card family as the Wrapped image. Shows nothing personal unless the person chose to share.
export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const username = (await params).username.toLowerCase();
  const shared = USERNAME_RE.test(username) ? await loadShared(username).catch(() => null) : null;
  const s = shared?.snap;
  const display = await readFile(join(process.cwd(), "src/assets/bricolage-800.ttf")).catch(() => null);
  const row = (label: string, items: string[]) => (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontSize: 26, color: "#b3b3b3" }}>{label}</div>
      <div style={{ display: "flex", fontSize: 44, fontWeight: 800, lineHeight: 1.2 }}>{items.join("  ·  ")}</div>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "#000", color: "#fff", fontFamily: display ? "Bricolage" : "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 36, fontWeight: 800 }}>
          <div style={{ display: "flex", color: "#ff4d2e" }}>Visorr · Spotify taste</div>
          <div style={{ display: "flex", opacity: 0.9 }}>{`@${username}`}</div>
        </div>
        {s ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            {row("Top artists", s.artists.slice(0, 3).map((a) => a.name))}
            {row("Top tracks", s.tracks.slice(0, 2).map((t) => t.title))}
            {s.genres.length > 0 && row("Top genres", s.genres.slice(0, 3))}
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 84, fontWeight: 900, lineHeight: 1.05 }}>Share your Spotify taste</div>
        )}
        <div style={{ display: "flex", fontSize: 28, opacity: 0.9 }}>{s ? "Shared by choice" : "Link Spotify, then switch sharing on."}</div>
      </div>
    ),
    { ...size, fonts: display ? [{ name: "Bricolage", data: display, weight: 800, style: "normal" }] : undefined },
  );
}
