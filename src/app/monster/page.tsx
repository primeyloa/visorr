import type { Metadata } from "next";
import Link from "next/link";
import { getMe } from "@/lib/profile/data";
import { loadBestMatches, loadSharable, type BestMatches, type MixTrack } from "@/lib/taste-monster/data";
import { ForYouRail } from "@/components/picks";
import { Rail, Tile } from "@/components/media";
import MonsterPicker from "./picker";
import s from "./monster.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Taste Monster - Visorr" };

const MIN_SONGS = 3;

export default async function MonsterIndex() {
  const me = await getMe();
  let best: BestMatches | null = null;
  let failed = false;
  if (me.state === "ready") {
    // Matches are a bonus: a failure shows a note, the picker still works.
    best = await loadBestMatches(me.username, 5).catch(() => { failed = true; return null; });
  }
  // Songs both could share, from the closest match. A failure just hides the row.
  let share: MixTrack[] = [];
  const top = best?.matches[0];
  if (me.state === "ready" && top && best!.count >= MIN_SONGS) share = await loadSharable(me.username, top.username).catch(() => []);
  return (
    <div>
      <MonsterPicker mine={me.state === "ready" ? me.username : ""} people={best?.matches.map((m) => m.username) ?? []} />
      {me.state === "ready" && (
        <section className={s.best}>
          <h2>Your best matches</h2>
          {failed && <p className="muted">Could not load matches. Try again later.</p>}
          {best && best.count < MIN_SONGS && (
            <p className="muted">Post {MIN_SONGS - best.count} more song{MIN_SONGS - best.count === 1 ? "" : "s"} to see who your taste matches.</p>
          )}
          {best && best.count >= MIN_SONGS && best.matches.length === 0 && (
            <p className="muted">No matches yet. More people need to post.</p>
          )}
          {best && best.count >= MIN_SONGS && best.matches.length > 0 && (
            <ol className={s.list}>
              {best.matches.map((m, i) => (
                <li key={m.username}>
                  <Link href={`/monster/${encodeURIComponent(me.username)}/${encodeURIComponent(m.username)}`} className={s.row}>
                    <span className={s.rank}>{i + 1}</span>
                    <span className={s.name}>@{m.username}</span>
                    <span className={s.score}>{m.score}<small>/100</small></span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
      {top && share.length > 0 && (
        <Rail label={`Songs you and @${top.username} could share`}>
          {share.map((t) => <Tile key={t.id} track={t}>{t.genre && <span className="meta">{t.genre}</span>}</Tile>)}
        </Rail>
      )}
      {me.state === "ready" && <ForYouRail label="New songs for your monster" />}
      {me.state === "ready" && <p><Link href={`/u/${me.username}/wrapped`}>See your Wrapped</Link></p>}
      {me.state === "new" && <p className="muted"><Link href="/welcome">Pick a username</Link> to see your best matches.</p>}
    </div>
  );
}
