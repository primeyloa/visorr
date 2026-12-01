import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadMonster } from "@/lib/taste-monster/data";
import { Cover, Rail, Share, Tile } from "@/components/media";
import { big } from "@/components/art";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ a: string; b: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { a, b } = await params;
  const title = `${decodeURIComponent(a)} x ${decodeURIComponent(b)} - Taste Monster`;
  return { title, openGraph: { title }, twitter: { card: "summary_large_image", title } };
}

export default async function MonsterPage({ params }: Props) {
  const a = decodeURIComponent((await params).a);
  const b = decodeURIComponent((await params).b);
  const m = await loadMonster(a, b); // throws on DB errors -> 500; null only when no songs
  if (!m) notFound();
  const lead = m.mix.find((t) => t.art_url);

  return (
    <>
      <section className="stage m-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {lead && <img className="bg" src={big(lead.art_url, 300)!} alt="" />}
        <span className="shade" />
        <div>
          <p className="who">{m.a} x {m.b}</p>
          <h1>{m.name}</h1>
          <div className="score-panel glass">
            <span className="lbl">Taste match</span>
            <span className="score">{m.score}<small>/100</small></span>
          </div>
          <div className="facts">
            <Share title={`${m.a} x ${m.b}: ${m.name}`} />
            <p>{m.shared} shared song{m.shared === 1 ? "" : "s"}</p>
          </div>
        </div>
        {lead && <Cover track={lead} px={1000} />}
      </section>

      <Rail label="Stitched mix">
        {m.mix.map((t) => <Tile key={t.id} track={t} />)}
      </Rail>
    </>
  );
}
