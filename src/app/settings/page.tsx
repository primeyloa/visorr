import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/profile/data";
import { linkState } from "@/lib/spotify/api";
import { loadSettings } from "@/lib/settings/data";
import SpotifyLink from "./profile/spotify-link";
import Toggles from "./toggles";
import SuggestReset from "./suggest-reset";
import PlaybackSettings from "./playback";
import Danger from "./danger";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings - Visorr" };

export default async function Settings() {
  const me = await getMe();
  if (me.state === "out") redirect("/login");
  if (me.state === "new") redirect("/welcome");
  if (me.state === "error") return <div className="error">Could not load your settings. Refresh to try again.</div>;

  const [settings, sp] = await Promise.all([loadSettings(me.id), linkState()]);
  return (
    <div className="stack">
      <h1>Settings</h1>
      {me.isAdmin && <p><Link href="/admin" className="btn ghost">Admin tools</Link></p>}

      <section className="glass stack" aria-labelledby="s-go">
        <h2 id="s-go">Everything in Visorr</h2>
        <div className="row">
          <Link href={`/u/${me.username}`} className="btn ghost">My profile</Link>
          <Link href={`/u/${me.username}/wrapped`} className="btn ghost">My Wrapped</Link>
          <Link href="/notifications" className="btn ghost">Notifications</Link>
          <Link href="/feed" className="btn ghost">Feed</Link>
          <Link href="/search" className="btn ghost">Post a song</Link>
          <Link href="/hum" className="btn ghost">Hum</Link>
          <Link href="/monster" className="btn ghost">Taste Monster</Link>
          <Link href="/genre" className="btn ghost">Genres</Link>
          <Link href="/genre/lab" className="btn ghost">Genre Lab</Link>
          <Link href="/seance" className="btn ghost">Séance</Link>
          <Link href="/charts" className="btn ghost">Charts</Link>
          <Link href="/prompt" className="btn ghost">Prompt</Link>
          <Link href="/rooms" className="btn ghost">Rooms</Link>
        </div>
      </section>

      <section className="glass stack" aria-labelledby="s-profile">
        <h2 id="s-profile">Profile</h2>
        <p className="muted">Username (once every 14 days), colour, favourite genres and bio.</p>
        <p><Link href="/settings/profile" className="btn ghost">Edit profile</Link></p>
      </section>

      <section className="glass stack" aria-labelledby="s-spotify">
        <h2 id="s-spotify">Spotify</h2>
        <SpotifyLink setup={sp.setup} linked={sp.linked} name={sp.name} notice={null} />
      </section>

      <section className="glass stack" aria-labelledby="s-notify">
        <h2 id="s-notify">Notifications</h2>
        <p className="muted">A type you turn off is not created for you at all. <Link href="/notifications">See your notifications</Link></p>
        <Toggles initial={settings} items={[
          { key: "notify_follow", label: "Someone follows me" },
          { key: "notify_reaction", label: "Someone reacts to my Story" },
          { key: "notify_comment", label: "Someone comments on my Story" },
          { key: "notify_reply", label: "Someone replies to my comment" },
        ]} />
        <p className="muted">Room and prompt alerts do not exist yet, so there is nothing to switch.</p>
      </section>

      <section className="glass stack" aria-labelledby="s-privacy">
        <h2 id="s-privacy">Privacy</h2>
        <p className="muted">Hiding removes it from your profile page, your Wrapped page and share cards. It is not a full block: your Stories and direct links (such as a Taste Monster link) stay public. You still see your own Wrapped and Taste DNA.</p>
        <Toggles initial={settings} items={[
          { key: "hide_wrapped", label: "Hide my Wrapped (page and share card)" },
          { key: "hide_dna", label: "Hide my Taste DNA (profile page and share card)" },
          { key: "hide_from_monster", label: "Leave me out of Taste Monster matches", hint: "(a direct monster link still works)" },
        ]} />
      </section>

      <section className="glass stack" aria-labelledby="s-suggest">
        <h2 id="s-suggest">Suggestions</h2>
        <Toggles initial={settings} items={[
          { key: "suggest_personal", label: "Use my posts and likes to pick songs for me" },
          { key: "suggest_spotify", label: "Use my Spotify taste too", hint: "(needs Spotify linked)" },
        ]} />
        <SuggestReset />
      </section>

      <section className="glass stack" aria-labelledby="s-play">
        <h2 id="s-play">Playback</h2>
        <PlaybackSettings />
      </section>

      <section className="glass stack" aria-labelledby="s-data">
        <h2 id="s-data">Your data and danger zone</h2>
        <Danger username={me.username} />
      </section>
    </div>
  );
}
