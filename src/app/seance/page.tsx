import type { Metadata } from "next";
import Link from "next/link";
import { getMe } from "@/lib/profile/data";
import { loadSeance } from "@/lib/seance/data";
import { tasteHints } from "@/lib/suggest/data";
import { tasteRank } from "@/lib/suggest/reasons";
import { ReasonChip } from "@/components/picks";
import { Cover } from "@/components/media";
import RaiseButton from "@/components/raise-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Séance - Visorr",
  description: "Forgotten songs, called back from the dead.",
};

export default async function SeancePage() {
  const [{ songs: raw, seeded }, me] = await Promise.all([loadSeance(), getMe()]);
  const songs = tasteRank(raw, await tasteHints(me));
  const next = songs.filter((s) => s.why).length;
  const signedIn = me.state === "new" || me.state === "ready";

  return (
    <div>
      <header className="page-head">
        <h1>Séance</h1>
        <p className="muted">Songs nobody has touched in a while. Press play. Raise the ones you love.</p>
      </header>
      {songs.length === 0 ? (
        <div className="empty">
          <h2>The spirits are quiet</h2>
          <p>Nothing is forgotten yet. Every song here is still alive.</p>
          <Link href="/search" className="btn">Post a song</Link>
        </div>
      ) : (
        <>
          {seeded && <p className="muted">Nothing has slept long enough on Visorr yet. These old spirits are here for the demo.</p>}
          {next > 0 && <p className="muted">Raise these next: the first {next} match your taste.</p>}
          <ol className="seance-list">
            {songs.map((s, i) => (
              <li key={s.song_id} className="seance-row">
                <span className="seance-n" aria-hidden="true">{i + 1}</span>
                <Cover track={{ id: s.song_id, title: s.title, artist: s.artist, art_url: s.art_url, preview_url: s.preview_url }} px={300} className="seance-cover" />
                <div className="seance-info">
                  <strong>{s.title}</strong>
                  <span>{s.artist}</span>
                  <ReasonChip reason={s.why ? { label: s.why } : undefined} />
                  <span className="meta">
                    {s.first_username ? <>First posted by <Link href={`/u/${s.first_username}`}>{s.first_username}</Link></> : "From the archive"}
                    {" · slept "}{s.label}
                  </span>
                </div>
                <RaiseButton song={{ id: s.song_id, title: s.title, artist: s.artist, art_url: s.art_url, preview_url: s.preview_url }} signedIn={signedIn} />
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
