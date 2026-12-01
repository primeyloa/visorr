import Link from "next/link";
import DnaBars from "@/components/dna-bars";
import HomeExtras from "@/components/home-extras";
import { getMe, loadStories, loadStreak } from "@/lib/profile/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const me = await getMe();

  if (me.state === "ready") {
    const [streak, stories] = await Promise.all([loadStreak(me.username), loadStories(me.username, 100).catch(() => [])]);
    return (
      <section>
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
        <HomeExtras />
        <DnaBars genres={stories.map((s) => s.genre)} />
      </section>
    );
  }

  return (
    <section className="hero">
      <h1>Show off your taste. Find your Taste Monster.</h1>
      <p>Post the songs you love. Pick a friend. We stitch your tastes into one monster.</p>
      <div className="row">
        {me.state === "new" ? (
          <Link href="/welcome" className="btn">Pick your username</Link>
        ) : (
          <Link href="/monster" className="btn">Make a Monster</Link>
        )}
        <Link href="/feed" className="btn ghost">Feed</Link>
        <Link href="/search" className="btn ghost">Search</Link>
      </div>
      <Link href="/monster/nova/kito" className="demo">See a demo: nova x kito</Link>
      <HomeExtras />
    </section>
  );
}
