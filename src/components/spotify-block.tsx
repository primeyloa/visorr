import DnaBars from "@/components/dna-bars";
import { spotifyTop } from "@/lib/spotify/api";

// Owner-only: shown on your own profile. Renders nothing when not linked or Spotify fails.
export default async function SpotifyBlock({ userId }: { userId: string }) {
  const t = await spotifyTop(userId);
  if (!t || (!t.artists.length && !t.tracks.length)) return null;
  return (
    <section className="glass dna-panel stack" aria-label="Your Spotify">
      <h2>Your Spotify</h2>
      <p className="muted">Top artists</p>
      <p>{t.artists.map((a) => a.name).join(", ")}</p>
      <p className="muted">Top tracks</p>
      <ul className="stack">
        {t.tracks.slice(0, 5).map((s) => <li key={`${s.title}|${s.artist}`}>{s.title} <span className="muted">{s.artist}</span></li>)}
      </ul>
      <DnaBars genres={t.genres} />
    </section>
  );
}
