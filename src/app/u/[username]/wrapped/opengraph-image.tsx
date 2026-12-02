import { ImageResponse } from "next/og";
import { USERNAME_RE } from "@/lib/profile/data";
import { publicPrefs } from "@/lib/settings/data";
import { loadWrapped } from "@/lib/profile/wrapped";

export const alt = "Visorr Wrapped";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

// The share image shows all-time numbers: a link has no way to say "month".
export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const username = (await params).username.toLowerCase();
  const hidden = USERNAME_RE.test(username) && !(await publicPrefs(username)).showWrapped; // Settings > Privacy
  const w = USERNAME_RE.test(username) && !hidden ? await loadWrapped(username, "all").catch(() => null) : null;
  const ready = w && !w.locked;
  const stat = (big: string, label: string) => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", fontSize: 64, fontWeight: 900 }}>{big}</div>
      <div style={{ display: "flex", fontSize: 26, opacity: 0.85 }}>{label}</div>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "linear-gradient(135deg,#7c3aed,#db2777 85%)", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 36, fontWeight: 800 }}>
          <div style={{ display: "flex" }}>Visorr Wrapped</div>
          <div style={{ display: "flex", opacity: 0.9 }}>{`@${username}`}</div>
        </div>
        {ready ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, opacity: 0.85 }}>Top artist</div>
            <div style={{ display: "flex", fontSize: 110, fontWeight: 900, lineHeight: 1.05 }}>{w.topArtist?.name ?? "-"}</div>
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 84, fontWeight: 900, lineHeight: 1.05 }}>Find your Wrapped</div>
        )}
        {ready ? (
          <div style={{ display: "flex", gap: 24 }}>
            {stat(String(w.stories), "Stories")}
            {stat(w.topGenre?.name ?? "-", "Top genre")}
            {stat(`${w.longestStreak}d`, "Longest streak")}
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 32, opacity: 0.9 }}>Post 5 songs to unlock it.</div>
        )}
      </div>
    ),
    size,
  );
}
