import Count from "@/components/count";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicPrefs } from "@/lib/settings/data";
import { getMe, USERNAME_RE } from "@/lib/profile/data";
import { loadWrapped, parsePeriod, UNLOCK_AT, type Wrapped } from "@/lib/profile/wrapped";
import s from "./wrapped.module.css";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ p?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const title = `@${username.toLowerCase()}'s Wrapped - Visorr`;
  return { title, openGraph: { title }, twitter: { card: "summary_large_image", title } };
}

type Card = { cls: string; kicker: string; big: string; line: string; art?: string | null };

function cards(w: Wrapped): Card[] {
  return [
    { cls: s.c1, kicker: "You shared", big: String(w.stories), line: `Stor${w.stories === 1 ? "y" : "ies"} · ${w.songs} different song${w.songs === 1 ? "" : "s"}` },
    { cls: s.c2, kicker: "Top artist", big: w.topArtist?.name ?? "Nobody yet", line: w.topArtist ? `${w.topArtist.n} time${w.topArtist.n === 1 ? "" : "s"}` : "Post songs to find out", art: w.topSong?.art },
    { cls: s.c3, kicker: "Top genre", big: w.topGenre?.name ?? "No genre yet", line: w.topGenre ? `${w.topGenre.n} song${w.topGenre.n === 1 ? "" : "s"}` : "Songs with a genre show up here" },
    { cls: s.c4, kicker: "Longest streak", big: `${w.longestStreak}`, line: `day${w.longestStreak === 1 ? "" : "s"} in a row` },
    { cls: s.c5, kicker: "Closest Taste Monster friend", big: w.friend ? `@${w.friend.username}` : "Not found yet", line: w.friend ? `${w.friend.score}/100 match` : "More people need to post" },
  ];
}

export default async function WrappedPage({ params, searchParams }: Props) {
  const { username: raw } = await params;
  const username = raw.toLowerCase();
  if (!USERNAME_RE.test(username)) notFound();
  const [prefs, me] = await Promise.all([publicPrefs(username), getMe()]);
  if (!prefs.showWrapped && !(me.state === "ready" && me.username.toLowerCase() === username)) {
    return (
      <div>
        <h1>@{username}&apos;s Wrapped</h1>
        <p className="muted">This person keeps their Wrapped private.</p>
        <p><Link href={`/u/${username}`}>Back to profile</Link></p>
      </div>
    );
  }
  const asked = (await searchParams).p;
  let period = parsePeriod(asked);
  let w = await loadWrapped(username, period); // throws on DB errors -> 500
  if (!w) notFound();
  // No ?p given and this month is empty: show All time instead of an empty page.
  if (!asked && !w.locked && w.stories === 0) {
    period = "all";
    w = (await loadWrapped(username, "all")) ?? w;
  }

  const tabs = (
    <nav className={s.tabs} aria-label="Period">
      <Link href={`/u/${username}/wrapped`} className={period === "month" ? s.on : ""}>This month</Link>
      <Link href={`/u/${username}/wrapped?p=all`} className={period === "all" ? s.on : ""}>All time</Link>
    </nav>
  );

  if (w.locked) {
    return (
      <div>
        <h1>@{username}&apos;s Wrapped</h1>
        <section className={`${s.card} ${s.c1} ${s.locked}`}>
          <p className={s.kicker}>Locked</p>
          <p className={s.big}>{w.total}/{UNLOCK_AT}</p>
          <p className={s.line}>Post {UNLOCK_AT - w.total} more song{UNLOCK_AT - w.total === 1 ? "" : "s"} to unlock your Wrapped.</p>
          <Link href="/search" className="btn">Post a song</Link>
        </section>
      </div>
    );
  }

  return (
    <div>
      <h1>@{username}&apos;s Wrapped</h1>
      {tabs}
      <p className="muted">{w.label}</p>
      {w.stories === 0 ? (
        <p className="muted">No Stories in this period. <Link href={`/u/${username}/wrapped?p=all`}>See all time</Link>.</p>
      ) : (
        <>
          <div className={s.deck} tabIndex={0} aria-label="Wrapped cards, swipe sideways">
            {cards(w).map((c, i) => (
              <section key={i} id={`card-${i + 1}`} className={`${s.card} ${c.cls}`}>
                {c.art && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.art} alt="" width={96} height={96} className={s.art} />
                )}
                <p className={s.kicker}>{c.kicker}</p>
                <p className={s.big}>{/^\d+$/.test(c.big) ? <Count n={Number(c.big)} /> : c.big}</p>
                <p className={s.line}>{c.line}</p>
                <p className={s.step}>{i + 1} / 5</p>
              </section>
            ))}
          </div>
          <p className="muted">Swipe sideways.</p>
          <div className={s.dots}>
            {[1, 2, 3, 4, 5].map((n) => <a key={n} href={`#card-${n}`} aria-label={`Card ${n}`}>{n}</a>)}
          </div>
        </>
      )}
      <p><Link href={`/u/${username}`}>Back to profile</Link></p>
    </div>
  );
}
