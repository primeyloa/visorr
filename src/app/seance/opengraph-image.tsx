import { ImageResponse } from "next/og";

export const alt = "Séance on Visorr";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "linear-gradient(135deg,#1b0b2e,#0b0b10 70%)", color: "#f1f0f7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#ff4d2e", fontWeight: 800 }}>Visorr</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, opacity: 0.7 }}>Séance</div>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 800, lineHeight: 1.05 }}>Raise the songs everyone forgot</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, opacity: 0.8 }}>A spooky playlist of songs that went quiet.</div>
      </div>
    ),
    size,
  );
}
