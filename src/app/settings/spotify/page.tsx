import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CircleAlert, CircleCheck, Check, Info, X } from "lucide-react";
import { getMe } from "@/lib/profile/data";
import { linkState, spotifyTop } from "@/lib/spotify/api";
import { notice } from "@/lib/spotify/pure";
import SpotifyLink from "../profile/spotify-link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spotify - Visorr" };

// Friendly next steps for each reason the callback can send back. The short text comes from notice().
const HELP: Record<string, string> = {
  denied: "You pressed cancel on Spotify, so nothing was linked. Press Link Spotify when you are ready.",
  notallowed: "Spotify only lets people on the app's list sign in while the demo runs. Ask the owner to add your Spotify email under User Management, then try again.",
  error: "Something went wrong on the way back from Spotify. Try once more. If it keeps happening, tell the owner.",
  unset: "The owner has not switched Spotify on for this site yet. Nothing is wrong with your account.",
};

const DOES = ["Reads your top artists, top tracks and recently played songs (read-only)", "Tunes the songs we suggest to you", "Shows your top artists on your own profile"];
const DOES_NOT = ["Post, like or follow for you", "Touch your playlists or playback", "Put your Spotify login in your browser (tokens stay on the server)"];

export default async function SpotifyPage({ searchParams }: { searchParams: Promise<{ spotify?: string }> }) {
  const me = await getMe();
  if (me.state === "out") redirect("/login");
  if (me.state === "new") redirect("/welcome");
  if (me.state === "error") return <div className="error">Could not load this page. Refresh to try again.</div>;

  const [sp, { spotify }] = await Promise.all([linkState(), searchParams]);
  const n = notice(spotify);
  const relink = sp.linked && (await spotifyTop(me.id))?.relink === true; // lazy: cached for 6 hours
  const step = sp.linked ? 4 : 1;
  const steps = [
    ["Press Link Spotify", "You go to Spotify's own page."],
    ["Say yes on Spotify", "We ask to read your top artists, tracks and recent plays."],
    ["Come back here", "You land on this page and see your name below."],
  ];

  return (
    <div className="settings sp-page">
      <p><Link href="/settings" className="back"><ArrowLeft aria-hidden="true" size={18} />Settings</Link></p>
      <h1 className="set-title">Spotify</h1>

      {n && (
        <div className={`banner ${n.tone}`} role="status">
          {n.tone === "ok" ? <CircleCheck aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
          <div><strong>{n.text}</strong>{n.tone === "bad" && spotify && HELP[spotify] && <p>{HELP[spotify]}</p>}</div>
        </div>
      )}

      {relink && (
        <div className="banner bad" role="status">
          <CircleAlert aria-hidden="true" />
          <div>
            <strong>Re-link to improve picks</strong>
            <p>Your link was made before we asked to read what you played recently. It takes one tap and adds read-only access. <a href="/api/spotify/login">Re-link Spotify</a></p>
          </div>
        </div>
      )}

      <section className="card demo" aria-label="Demo access">
        <Info aria-hidden="true" />
        <p><strong>Demo notice.</strong> While the demo runs, only emails added in the Spotify app&apos;s User Management can sign in. If linking says you are not allowed, ask the owner to add your Spotify email first.</p>
      </section>

      <div className="sp-cols">
        <section className="card" aria-labelledby="sp-does">
          <h2 id="sp-does">What linking does</h2>
          <ul className="ticks">{DOES.map((t) => <li key={t}><Check aria-hidden="true" />{t}</li>)}</ul>
        </section>
        <section className="card" aria-labelledby="sp-not">
          <h2 id="sp-not">What it never does</h2>
          <ul className="ticks no">{DOES_NOT.map((t) => <li key={t}><X aria-hidden="true" />{t}</li>)}</ul>
        </section>
      </div>

      <section className="card" aria-labelledby="sp-steps">
        <h2 id="sp-steps">{sp.linked ? "You are linked" : "Link in three steps"}</h2>
        <ol className="steps">
          {steps.map(([t, d], i) => (
            <li key={t} className={step > i + 1 ? "done" : step === i + 1 ? "now" : ""}>
              <span className="step-n">{step > i + 1 ? <Check aria-hidden="true" size={18} /> : i + 1}</span>
              <div><strong>{t}</strong><p className="muted">{d}</p></div>
            </li>
          ))}
        </ol>
        <SpotifyLink setup={sp.setup} linked={sp.linked} name={sp.name} notice={null} />
        {sp.linked && <p className="muted">Turn Spotify picks on or off in <Link href="/settings#s-suggest">Suggestions</Link>. Your taste stays private unless you choose to <Link href="/settings#s-share">share it</Link>.</p>}
      </section>
    </div>
  );
}
