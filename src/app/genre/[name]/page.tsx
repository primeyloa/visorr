import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { freshPreview, genreTopSongs } from "@/lib/genre-lab/data";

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
  return (
    <div>
      <h1>{rows[0].genre ?? name}</h1>
      <p className="muted">Ranked by how many Stories feature each song. <Link href={`/genre/lab?a=${encodeURIComponent(name)}`}>Mix it in the Genre Lab</Link></p>
      <ol className="list">
        {songs.map((t) => (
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
              <div className="count">{t.story_count} stor{t.story_count === 1 ? "y" : "ies"}</div>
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
