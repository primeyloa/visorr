import { readFile } from "node:fs/promises";
import { join } from "node:path";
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
  const display = await readFile(join(process.cwd(), "src/assets/bricolage-800.ttf")).catch(() => null);
  const lead = art[0]?.art_url?.replace(/\/\d+x\d+-/, "/1000x1000-");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#000", color: "#fff", fontFamily: display ? "Bricolage" : "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 630, padding: 56 }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>
            <div style={{ display: "flex", width: 34, height: 22, borderRadius: 6, marginRight: 14, background: "#ff4d2e" }} />
            Visorr
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, color: "#b3b3b3", marginBottom: 12 }}>{`${a} x ${b}`}</div>
            <div style={{ display: "flex", fontSize: 68, fontWeight: 800, lineHeight: 0.95, letterSpacing: -3 }}>{m ? m.name : "Find your Taste Monster"}</div>
          </div>
          <div style={{ display: "flex", alignItems: "baseline" }}>
            <div style={{ display: "flex", fontSize: 170, fontWeight: 800, lineHeight: 0.8, letterSpacing: -10, color: "#ff4d2e" }}>{m ? String(m.score) : "?"}</div>
            <div style={{ display: "flex", fontSize: 40, marginLeft: 12, color: "#b3b3b3" }}>/100</div>
          </div>
        </div>
        {lead ? (
          <img src={lead} width={570} height={630} alt="" style={{ objectFit: "cover" }} />
        ) : (
          <div style={{ display: "flex", width: 570, height: 630, background: "#1b1b1b" }} />
        )}
      </div>
    ),
    { ...size, fonts: display ? [{ name: "Bricolage", data: display, weight: 800, style: "normal" }] : undefined },
  );
}
