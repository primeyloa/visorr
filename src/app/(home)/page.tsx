import Link from "next/link";
import DnaBars from "@/components/dna-bars";
import { ForYouRail } from "@/components/picks";
import HomeExtras from "@/components/home-extras";
import { Cover, Rail, Tile } from "@/components/media";
import { big } from "@/components/art";
import { getMe, loadStories, loadStreak } from "@/lib/profile/data";
import { loadMonster } from "@/lib/taste-monster/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const me = await getMe();

  if (me.state === "ready") {
    const [streak, stories] = await Promise.all([loadStreak(me.username), loadStories(me.username, 100).catch(() => [])]);
    return (
      <>
        <section className="me-hero">
          <div className="phead">
            <span className="avatar" style={{ background: me.color }}>{me.username[0].toUpperCase()}</span>
            <div>
              <h1>Welcome back, {me.username}</h1>
              <p className="muted">
                {streak > 0 ? <span className="streak">🔥 {streak}-day streak. Post today to keep it.</span> : "Post a song today to start a streak."}
              </p>
            </div>
          </div>
          <div className="row">
            <Link href="/search" className="btn">Post a song</Link>
            <Link href={`/u/${me.username}`} className="btn ghost">Your profile</Link>
            <Link href="/monster" className="btn ghost">Make a Monster</Link>
          </div>
        </section>
        {stories.length > 0 && (
          <Rail label="Your recent posts">
            {stories.slice(0, 20).map((s) => <Tile key={s.id} track={s} />)}
          </Rail>
        )}
        <ForYouRail />
        <HomeExtras />
        <DnaBars genres={stories.map((s) => s.genre)} />
      </>
    );
  }

  // The demo pair supplies real covers for the page; without it the page still works.
  const m = await loadMonster("nova", "kito").catch(() => null);
  const art = (m?.mix ?? []).filter((t) => t.art_url);

  return (
    <>
      <section className="home-hero">
        <div>
          <h1>Show off your taste. Find your Taste Monster.</h1>
          <p className="lede">Post the songs you love. Pick a friend. We stitch your tastes into one monster.</p>
          <div className="row">
            {me.state === "new" ? (
              <Link href="/welcome" className="btn">Pick your username</Link>
            ) : (
              <Link href="/monster" className="btn">Make a Monster</Link>
            )}
            <Link href="/feed" className="btn ghost">See the feed</Link>
          </div>
        </div>
        {art.length >= 5 && (
          <div className="wall">
            {art.slice(0, 6).map((t, i) => <Cover key={t.id} track={t} px={i === 0 ? 1000 : 500} />)}
          </div>
        )}
      </section>

      {m && (
        <>
          <Rail label={`${m.a} x ${m.b}: the stitched mix`}>
            {m.mix.map((t) => <Tile key={t.id} track={t} />)}
          </Rail>

          <Link href={`/monster/${m.a}/${m.b}`} className="stage pair-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {art[0] && <img className="bg" src={big(art[0].art_url, 300)!} alt="" />}
            <span className="shade" />
            <div>
              <p className="who">{m.a} x {m.b}</p>
              <h2>{m.name}</h2>
              <span className="btn">Open this monster</span>
            </div>
            <div className="score-panel glass">
              <span className="lbl">Taste match</span>
              <span className="score">{m.score}<small>/100</small></span>
            </div>
          </Link>
        </>
      )}
      <HomeExtras />
    </>
  );
}
