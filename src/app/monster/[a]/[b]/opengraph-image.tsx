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
  const art = (m?.mix ?? []).filter((t) => t.art_url).slice(0, 6);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "linear-gradient(135deg,#2a1456,#0b0b10 70%)", color: "#f1f0f7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 36 }}>
          <div style={{ display: "flex", color: "#a78bfa", fontWeight: 800 }}>Visorr</div>
          <div style={{ display: "flex", opacity: 0.85 }}>{`${a} x ${b}`}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 700 }}>
            <div style={{ display: "flex", fontSize: 28, opacity: 0.7 }}>Taste Monster</div>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>{m ? m.name : "Find your Taste Monster"}</div>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", color: "#a78bfa", fontWeight: 800 }}>
            <div style={{ display: "flex", fontSize: 200 }}>{m ? String(m.score) : "?"}</div>
            <div style={{ display: "flex", fontSize: 48, color: "#9a98ad" }}>/100</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {art.map((t) => (
            <img key={t.id} src={t.art_url!} width={120} height={120} alt="" style={{ borderRadius: 12 }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
