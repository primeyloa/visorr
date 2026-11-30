import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadMonster } from "@/lib/taste-monster/data";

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

  return (
    <div>
      <section className="monster">
        <p className="users">{m.a} x {m.b}</p>
        <h1>{m.name}</h1>
        <div className="score">{m.score}<small>/100</small></div>
        <p className="muted">{m.shared} shared song{m.shared === 1 ? "" : "s"}</p>
        <div className="strip">
          {m.mix.filter((t) => t.art_url).slice(0, 6).map((t) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={t.id} src={t.art_url!} alt="" />
          ))}
        </div>
      </section>
      <h2>Stitched mix</h2>
      <ol className="list">
        {m.mix.map((t) => (
          <li key={t.id} className="item">
            {t.art_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.art_url} alt="" width={56} height={56} />
            ) : (
              <span />
            )}
            <div>
              <div className="title">{t.title}</div>
              <div className="sub">{t.artist}</div>
            </div>
            {t.preview_url && (
              <div className="extra">
                <audio controls preload="none" src={t.preview_url} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
