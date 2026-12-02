import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DeleteStory from "@/components/delete-story";
import DnaBars from "@/components/dna-bars";
import ProfileActions from "@/components/profile-actions";
import SpotifyBlock from "@/components/spotify-block";
import TasteCard from "@/components/taste-card";
import { asOf, isStale } from "@/lib/spotify/share";
import { loadShared } from "@/lib/spotify/shared";
import StoryFooter from "@/components/story-footer";
import { Tile } from "@/components/media";
import { big } from "@/components/art";
import { publicPrefs } from "@/lib/settings/data";
import { getMe, loadProfile, loadStories, loadStreak, USERNAME_RE } from "@/lib/profile/data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${username.toLowerCase()} on Visorr` };
}

export default async function Profile({ params }: { params: Promise<{ username: string }> }) {
  const { username: raw } = await params;
  const username = raw.toLowerCase();
  if (!USERNAME_RE.test(username)) notFound();

  const profile = await loadProfile(username);
  if (!profile) notFound();
  const [stories, streak, me, prefs, shared] = await Promise.all([loadStories(username, 60), loadStreak(username), getMe(), publicPrefs(username), loadShared(username)]);

  const mine = me.state === "ready" && me.username.toLowerCase() === profile.username.toLowerCase();

  const showDna = prefs.showDna || mine;
  const showWrapped = prefs.showWrapped || mine;
  const lead = stories.find((s) => s.art_url);

  return (
    <div>
      <section className="stage p-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {lead && <img className="bg" src={big(lead.art_url, 300)!} alt="" />}
        <span className="shade" />
        <div>
          <header className="phead">
            <span className="avatar" style={{ background: profile.color }}>{profile.username[0].toUpperCase()}</span>
            <div>
              <h1>@{profile.username}</h1>
              {mine && me.state === "ready" && me.isAdmin && <p className="muted"><strong>Admin</strong> · no limits, can remove anything</p>}
              {profile.bio && <p className="muted">{profile.bio}</p>}
              <p className="muted">
                {profile.story_count} {profile.story_count === 1 ? "Story" : "Stories"}
                {streak > 0 && <span className="streak" title="Days in a row with a Story"> 🔥 {streak}-day streak</span>}
              </p>
            </div>
          </header>
          <div className="row">
            {mine && <Link href="/search" className="btn">Post a song</Link>}
            {showWrapped && <Link href={`/u/${profile.username}/wrapped`} className="btn ghost">Wrapped</Link>}
            {mine && <Link href="/settings" className="btn ghost">Settings</Link>}
            <ProfileActions username={profile.username} />
          </div>
        </div>
        {showDna && <div className="glass dna-panel"><DnaBars genres={stories.map((s) => s.genre)} /></div>}
      </section>

      {mine && me.state === "ready" && <SpotifyBlock userId={me.id} />}
      {shared && !mine && (
        <TasteCard snap={{ ...shared.snap, artists: shared.snap.artists.slice(0, 6), tracks: shared.snap.tracks.slice(0, 5) }} title="Spotify taste"
          asOf={asOf(shared.updatedAt)} stale={isStale(shared.updatedAt)} note={`@${profile.username} chose to share this.`}>
          <div className="taste-actions">
            <Link href={`/u/${profile.username}/taste`} className="btn ghost">See all and share</Link>
            {me.state === "ready" && <Link href={`/monster/${me.username}/${profile.username}`} className="btn ghost">Compare taste</Link>}
          </div>
        </TasteCard>
      )}

      <h2>Stories</h2>
      {stories.length === 0 ? (
        <div className="empty">
          <p>{mine ? "You have not posted yet." : "No Stories yet."}</p>
          {mine && <Link href="/search" className="btn">Post your first song</Link>}
        </div>
      ) : (
        <ul className="posts">
          {stories.map((s) => (
            <li key={s.id} className="post">
              <Tile track={{ ...s, id: s.id }}>
                <Link href={`/song/${s.song_id}`} className="muted">Song page</Link>
                <div className="extra">
                  {s.note && <p className="note">{s.note}</p>}
                  <StoryFooter storyId={s.id} />
                  {mine && <DeleteStory id={s.id} />}
                </div>
              </Tile>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
