import type { ReactNode } from "react";
import PlayInSpotify from "./play-in-spotify";
import type { Snapshot } from "@/lib/spotify/share";

/** Round avatar chips, numbered track rows with the Play in Spotify pill, genre chips. Used for the private and the public view, so both look the same. */
export default function TasteCard({ snap, title, asOf, stale, note, children }: {
  snap: Snapshot; title: string; asOf?: string; stale?: boolean; note?: ReactNode; children?: ReactNode;
}) {
  return (
    <section className="card taste" aria-label={title}>
      <div className="taste-head">
        <h2>{title}</h2>
        {asOf && <span className={`taste-asof${stale ? " old" : ""}`}>{stale ? "Old snapshot, as of " : "As of "}{asOf}</span>}
      </div>
      {note && <p className="muted taste-note">{note}</p>}

      {snap.artists.length > 0 && (
        <div className="taste-block">
          <h3>Top artists</h3>
          <ul className="taste-artists">
            {snap.artists.map((a) => (
              <li key={a.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {a.img ? <img src={a.img} alt="" width={64} height={64} loading="lazy" /> : <span className="taste-ph" aria-hidden="true">{a.name[0]}</span>}
                <span>{a.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {snap.tracks.length > 0 && (
        <div className="taste-block">
          <h3>Top tracks</h3>
          <ol className="taste-tracks">
            {snap.tracks.map((t) => (
              <li key={t.id}>
                <span className="taste-n">{t.rank}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {t.img ? <img src={t.img} alt="" width={48} height={48} loading="lazy" /> : <span className="taste-ph sq" aria-hidden="true">♪</span>}
                <span className="taste-t"><strong>{t.title}</strong><span className="muted">{t.artist}</span></span>
                <PlayInSpotify title={t.title} artist={t.artist} />
              </li>
            ))}
          </ol>
        </div>
      )}

      {snap.genres.length > 0 && (
        <div className="taste-block">
          <h3>Top genres</h3>
          <ul className="taste-genres">{snap.genres.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
      )}
      {children}
    </section>
  );
}
