import type { Metadata } from "next";
import Link from "next/link";
import TrendMark from "@/components/trend-mark";
import { loadChartArtists, loadChartSongs } from "@/lib/charts/data";
import s from "./charts.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Weekly charts on Visorr" };

export default async function Charts() {
  const [songs, artists] = await Promise.all([loadChartSongs(), loadChartArtists()]); // throws -> error page
  if (songs.length === 0) {
    return (
      <div>
        <h1>Weekly charts</h1>
        <div className="empty">
          <p>No songs posted this week yet. Be the first on the chart.</p>
          <Link href="/search" className="btn">Post a song</Link>
        </div>
      </div>
    );
  }
  return (
    <div>
      <h1>Weekly charts</h1>
      <p className="muted">The last 7 days. ▲ means it climbed since the week before.</p>
      <h2>Top songs</h2>
      <ol className={s.list}>
        {songs.map((r) => (
          <li key={r.song_id}>
            <Link href={`/song/${r.song_id}`} className={`${s.row}${r.rank === 1 ? ` ${s.top1}` : ""}`}>
              <span className={s.rank}>{r.rank}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.art_url ? <img className={s.art} src={r.art_url} alt="" width={56} height={56} /> : <span className={s.art} />}
              <span>
                <div className={s.title}>{r.title}</div>
                <div className={s.sub}>{r.artist}</div>
              </span>
              <span className={s.side}>
                <TrendMark rank={r.rank} prev={r.prev_rank} />
                <span>{r.plays} Stor{r.plays === 1 ? "y" : "ies"}</span>
              </span>
            </Link>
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
              <span>{r.plays} Stor{r.plays === 1 ? "y" : "ies"}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
