import { ImageResponse } from "next/og";
import { loadMonster } from "@/lib/taste-monster/data";

export const alt = "Taste Monster";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ a: string; b: string }> }) {
  const a = decodeURIComponent((await params).a);
  const b = decodeURIComponent((await params).b);
  const m = await loadMonster(a, b).catch(() => null); // errors already logged; fall back to the generic card
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", background: "linear-gradient(135deg,#2b0a4a,#0a2a4a)", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 40, opacity: 0.8 }}>{`${a} x ${b}`}</div>
        <div style={{ fontSize: 96, fontWeight: 700, marginTop: 16 }}>{m ? m.name : "Taste Monster"}</div>
        <div style={{ fontSize: 160, fontWeight: 700 }}>{m ? `${m.score}/100` : "?"}</div>
        <div style={{ fontSize: 32, opacity: 0.8 }}>
          {m ? m.mix.slice(0, 3).map((t) => t.title).join(" / ") : "Visorr"}
        </div>
      </div>
    ),
    size,
  );
}
