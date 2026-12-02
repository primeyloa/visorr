import { ImageResponse } from "next/og";
import { dnaBars, dnaName } from "@/lib/profile/dna";
import { publicPrefs } from "@/lib/settings/data";
import { loadProfile, loadStories, loadStreak, USERNAME_RE } from "@/lib/profile/data";

export const alt = "Visorr profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const username = (await params).username.toLowerCase();
  const ok = USERNAME_RE.test(username);
  // Errors are logged by the loaders; the card falls back to a generic one.
  const [profile, stories, streak] = ok
    ? await Promise.all([loadProfile(username).catch(() => null), loadStories(username, 60).catch(() => []), loadStreak(username)])
    : [null, [], 0];
  const showDna = ok ? (await publicPrefs(username)).showDna : true; // Settings > Privacy
  const bars = showDna ? dnaBars(stories.map((s) => s.genre), 4) : [];
  const color = profile?.color ?? "#a78bfa";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "linear-gradient(135deg,#2a1456,#0b0b10 70%)", color: "#f1f0f7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#a78bfa", fontWeight: 800 }}>Visorr</div>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 180, height: 180, borderRadius: 90, background: color, color: "#0b0b10", fontSize: 96, fontWeight: 800 }}>
            {(profile?.username ?? "?")[0].toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 800 }}>{profile ? `@${profile.username}` : "Visorr"}</div>
            <div style={{ display: "flex", fontSize: 34, opacity: 0.8 }}>
              {profile ? `${showDna ? `${dnaName(bars)} · ` : ""}${profile.story_count} Stories${streak > 0 ? ` · ${streak} day streak` : ""}` : "Show off your taste."}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {bars.map((b) => (
            <div key={b.genre} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "rgba(167,139,250,.22)", border: "2px solid #a78bfa", fontSize: 30 }}>
              {`${b.genre} ${b.pct}%`}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
