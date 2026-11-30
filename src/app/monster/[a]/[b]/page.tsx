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
      <h1>{m.name}</h1>
      <p><strong>{m.a}</strong> x <strong>{m.b}</strong></p>
      <p style={{ fontSize: "3rem", margin: 0 }}>{m.score}<small>/100</small></p>
      <p>{m.shared} shared song{m.shared === 1 ? "" : "s"}</p>
      <h2>Stitched mix</h2>
      <ol>
        {m.mix.map((t) => (
          <li key={t.id}>
            {t.art_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.art_url} alt="" width={56} height={56} />
            )}
            <span>{t.title} - {t.artist}</span>
            {t.preview_url && <audio controls preload="none" src={t.preview_url} />}
          </li>
        ))}
      </ol>
    </div>
  );
}
