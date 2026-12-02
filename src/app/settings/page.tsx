import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, Compass, Disc3, Ghost, FlaskConical, Headphones, Mic, MoonStar, PenLine, Shield, Sparkles, SquarePlus, Tags, Trophy, UserRound, Users, Wand2, Lock, Radio, Skull, ChevronRight, Share2, type LucideIcon } from "lucide-react";
import { getMe } from "@/lib/profile/data";
import { linkState } from "@/lib/spotify/api";
import { loadSettings } from "@/lib/settings/data";
import { loadMine } from "@/lib/spotify/shared";
import { asOf } from "@/lib/spotify/share";
import Toggles from "./toggles";
import SuggestReset from "./suggest-reset";
import PlaybackSettings from "./playback";
import Danger from "./danger";
import ShareTaste from "./share-taste";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings - Visorr" };

function Head({ id, icon: Icon, title }: { id: string; icon: LucideIcon; title: string }) {
  return (
    <header className="card-head">
      <span className="ico-badge"><Icon aria-hidden="true" strokeWidth={1.9} /></span>
      <h2 id={id}>{title}</h2>
    </header>
  );
}

export default async function Settings() {
  const me = await getMe();
  if (me.state === "out") redirect("/login");
  if (me.state === "new") redirect("/welcome");
  if (me.state === "error") return <div className="error">Could not load your settings. Refresh to try again.</div>;

  const [settings, sp, mine] = await Promise.all([loadSettings(me.id), linkState(), loadMine(me.id)]);
  const go: { href: string; label: string; icon: LucideIcon }[] = [
    { href: `/u/${me.username}`, label: "My profile", icon: UserRound },
    { href: `/u/${me.username}/wrapped`, label: "My Wrapped", icon: Sparkles },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/feed", label: "Feed", icon: Disc3 },
    { href: "/search", label: "Post a song", icon: SquarePlus },
    { href: "/hum", label: "Hum", icon: Mic },
    { href: "/monster", label: "Taste Monster", icon: Ghost },
    { href: "/genre", label: "Genres", icon: Tags },
    { href: "/genre/lab", label: "Genre Lab", icon: FlaskConical },
    { href: "/seance", label: "Séance", icon: MoonStar },
    { href: "/charts", label: "Charts", icon: Trophy },
    { href: "/prompt", label: "Prompt", icon: PenLine },
    { href: "/rooms", label: "Rooms", icon: Users },
    { href: "/spotify", label: "Search Spotify", icon: Headphones },
    { href: `/u/${me.username}/taste`, label: "Share my taste", icon: Share2 },
  ];
  const sections = [
    ["s-go", "Everything"], ["s-profile", "Profile"], ["s-spotify", "Spotify"], ["s-share", "Share taste"], ["s-notify", "Notifications"],
    ["s-privacy", "Privacy"], ["s-suggest", "Suggestions"], ["s-play", "Playback"], ["s-data", "Your data"],
  ];
  return (
    <div className="settings">
      <h1 className="set-title">Settings</h1>
      <div className="set-layout">
        <nav className="set-nav" aria-label="Settings sections">
          {sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <div className="set-body">
          {me.isAdmin && <p><Link href="/admin" className="btn ghost"><Shield aria-hidden="true" size={18} />Admin tools</Link></p>}

          <section className="card" aria-labelledby="s-go">
            <Head id="s-go" icon={Compass} title="Everything in Visorr" />
            <div className="jumps">
              {go.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="jump"><Icon aria-hidden="true" strokeWidth={1.8} /><span>{label}</span></Link>
              ))}
            </div>
          </section>

          <section className="card" aria-labelledby="s-profile">
            <Head id="s-profile" icon={UserRound} title="Profile" />
            <p className="muted">Username (once every 14 days), colour, favourite genres and bio.</p>
            <p><Link href="/settings/profile" className="btn ghost">Edit profile</Link></p>
          </section>

          <section className="card" aria-labelledby="s-spotify">
            <Head id="s-spotify" icon={Headphones} title="Spotify" />
            <p className="muted">
              {!sp.setup ? "Spotify is not set up on this site yet." : sp.linked ? `Linked as ${sp.name ?? "Spotify user"}.` : "Not linked. Linking reads your top artists and tracks so we can tune your picks."}
            </p>
            <p><Link href="/settings/spotify" className="btn ghost">{sp.linked ? "Manage Spotify" : "Set up Spotify"}<ChevronRight aria-hidden="true" size={18} /></Link></p>
          </section>

          <section className="card" aria-labelledby="s-share">
            <Head id="s-share" icon={Share2} title="Share my Spotify taste" />
            <ShareTaste linked={sp.linked} on={!!mine} asOf={mine ? asOf(mine.updatedAt) : ""} username={me.username} />
          </section>

          <section className="card" aria-labelledby="s-notify">
            <Head id="s-notify" icon={Bell} title="Notifications" />
            <p className="muted">A type you turn off is not created for you at all. <Link href="/notifications">See your notifications</Link></p>
            <Toggles initial={settings} items={[
              { key: "notify_follow", label: "Someone follows me" },
              { key: "notify_reaction", label: "Someone reacts to my Story" },
              { key: "notify_comment", label: "Someone comments on my Story" },
              { key: "notify_reply", label: "Someone replies to my comment" },
            ]} />
            <p className="muted">Room and prompt alerts do not exist yet, so there is nothing to switch.</p>
          </section>

          <section className="card" aria-labelledby="s-privacy">
            <Head id="s-privacy" icon={Lock} title="Privacy" />
            <p className="muted">Your shared Spotify taste is also hidden while you leave yourself out of Taste Monster matches.</p>
            <p className="muted">Hiding removes it from your profile page, your Wrapped page and share cards. It is not a full block: your Stories and direct links (such as a Taste Monster link) stay public. You still see your own Wrapped and Taste DNA.</p>
            <Toggles initial={settings} items={[
              { key: "hide_wrapped", label: "Hide my Wrapped (page and share card)" },
              { key: "hide_dna", label: "Hide my Taste DNA (profile page and share card)" },
              { key: "hide_from_monster", label: "Leave me out of Taste Monster matches", hint: "(a direct monster link still works)" },
            ]} />
          </section>

          <section className="card" aria-labelledby="s-suggest">
            <Head id="s-suggest" icon={Wand2} title="Suggestions" />
            <Toggles initial={settings} items={[
              { key: "suggest_personal", label: "Use my posts and likes to pick songs for me" },
              { key: "suggest_spotify", label: "Use my Spotify taste too", hint: "(needs Spotify linked)" },
              { key: "suggest_searches", label: "Use my searches for picks", hint: "(your last 200 searches, only you can see them)" },
            ]} />
            <p className="muted">Saved searches are included in your data export and removed when you delete your content.</p>
            <SuggestReset />
          </section>

          <section className="card" aria-labelledby="s-play">
            <Head id="s-play" icon={Radio} title="Playback" />
            <PlaybackSettings />
          </section>

          <section className="card card-danger" aria-labelledby="s-data">
            <Head id="s-data" icon={Skull} title="Your data and danger zone" />
            <Danger username={me.username} />
          </section>
        </div>
      </div>
    </div>
  );
}
