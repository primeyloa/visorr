import { ImageResponse } from "next/og";

export const alt = "Genre Lab hybrid";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

// File-convention images get no search params, so the hybrid card is the generic Genre Lab card.
// shortcut: per-hybrid image needs a /genre/lab/[a]/[b] route, add it if hybrids get shared a lot.
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "linear-gradient(135deg,#2a1456,#0b0b10 70%)", color: "#f1f0f7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#a78bfa", fontWeight: 800 }}>Visorr</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, opacity: 0.7 }}>Genre Lab</div>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 800, lineHeight: 1.05 }}>Stitch two genres into one hybrid</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, opacity: 0.8 }}>Afrobeats x Drill? Try it.</div>
      </div>
    ),
    size,
  );
}
