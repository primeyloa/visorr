import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { freshPreview, genreTopSongs } from "@/lib/genre-lab/data";
import { Cover, Tile } from "@/components/media";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const title = `${decodeURIComponent((await params).name)} - Top songs - Visorr`;
  return { title, openGraph: { title } };
}

export default async function GenrePage({ params }: Props) {
  const name = decodeURIComponent((await params).name);
  const rows = await genreTopSongs(name, 25); // throws on DB errors -> 500
  if (!rows.length) notFound();
  const songs = await Promise.all(rows.map(freshPreview));
  const [top, ...rest] = songs;
  const plural = (n: number) => `${n} stor${n === 1 ? "y" : "ies"}`;
  return (
    <div>
      <section className="g-top">
        <header className="page-head">
          <h1>{rows[0].genre ?? name}</h1>
          <p className="muted">Ranked by how many Stories feature each song. <Link href={`/genre/lab?a=${encodeURIComponent(name)}`}>Mix it in the Genre Lab</Link></p>
          <p><strong>{top.title}</strong> <span className="muted">by {top.artist}</span> <span className="count">{plural(top.story_count)}</span></p>
        </header>
        <Cover track={top} px={1000} rank={1} />
      </section>
      {rest.length > 0 && (
        <ol className="grid" start={2}>
          {rest.map((t, i) => (
            <li key={t.id}>
              <Tile track={t} rank={i + 2}><span className="count">{plural(t.story_count)}</span></Tile>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
