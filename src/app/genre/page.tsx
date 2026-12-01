import Link from "next/link";
import { genreCounts } from "@/lib/genre-lab/data";

export const dynamic = "force-dynamic";

export default async function GenreIndex() {
  const genres = await genreCounts(); // throws on DB errors -> error page
  return (
    <div>
      <header className="page-head">
        <h1>Genres</h1>
        <p className="muted">Pick one, or <Link href="/genre/lab">mix two in the Genre Lab</Link>.</p>
      </header>
      {genres.length === 0 ? (
        <div className="empty">
          <p>No genres yet. Post a Story to start one.</p>
          <Link href="/search" className="btn">Search a song</Link>
        </div>
      ) : (
        <ul className="chips">
          {genres.map((g) => (
            <li key={g.genre}>
              <Link className="chip" href={`/genre/${encodeURIComponent(g.genre)}`}>
                {g.genre} <small>{g.song_count} song{g.song_count === 1 ? "" : "s"}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
