import Count from "@/components/count";
import type { Metadata } from "next";
import Link from "next/link";
import TrendMark from "@/components/trend-mark";
import { loadChartArtists, loadChartSongs } from "@/lib/charts/data";
import { Tile } from "@/components/media";
import s from "./charts.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Weekly charts on Visorr" };

export default async function Charts() {
  const [songs, artists] = await Promise.all([loadChartSongs(), loadChartArtists()]); // throws -> error page
  if (songs.length === 0) {
    return (
      <div>
        <h1 className="charts-h1">Weekly charts</h1>
        <div className="empty">
          <p>No songs posted this week yet. Be the first on the chart.</p>
          <Link href="/search" className="btn">Post a song</Link>
        </div>
      </div>
    );
  }
  return (
    <div>
      <h1 className="charts-h1">Weekly charts</h1>
      <p className="muted">The last 7 days. ▲ means it climbed since the week before.</p>
      <h2>Top songs</h2>
      <ol className={`grid ${s.grid}`}>
        {songs.map((r) => (
          <li key={r.song_id}>
            <Tile track={{ id: r.song_id, title: r.title, artist: r.artist, art_url: r.art_url, preview_url: null }} rank={r.rank} px={500}>
              <span className={s.side}>
                <TrendMark rank={r.rank} prev={r.prev_rank} />
                <span><Count n={r.plays} /> Stor{r.plays === 1 ? "y" : "ies"}</span>
              </span>
              <Link href={`/song/${r.song_id}`} className={s.sub}>Song page</Link>
            </Tile>
          </li>
        ))}
      </ol>
      <h2>Top artists</h2>
      <ol className={s.list}>
        {artists.map((r) => (
          <li key={r.artist} className={s.row}>
            <span className={s.rank}>{r.rank}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.art_url ? <img className={s.art} src={r.art_url} alt="" width={56} height={56} /> : <span className={s.art} />}
            <span className={s.title}>{r.artist}</span>
            <span className={s.side}>
              <TrendMark rank={r.rank} prev={r.prev_rank} />
              <span><Count n={r.plays} /> Stor{r.plays === 1 ? "y" : "ies"}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
