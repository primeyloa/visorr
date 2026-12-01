import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DeleteStory from "@/components/delete-story";
import DnaBars from "@/components/dna-bars";
import ProfileActions from "@/components/profile-actions";
import StoryFooter from "@/components/story-footer";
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
  const [stories, streak, me] = await Promise.all([loadStories(username, 60), loadStreak(username), getMe()]);

  const mine = me.state === "ready" && me.username.toLowerCase() === profile.username.toLowerCase();

  return (
    <div>
      <header className="phead">
        <span className="avatar" style={{ background: profile.color }}>{profile.username[0].toUpperCase()}</span>
        <div>
          <h1>@{profile.username}</h1>
          {profile.bio && <p className="muted">{profile.bio}</p>}
          <p className="muted">
            {profile.story_count} {profile.story_count === 1 ? "Story" : "Stories"}
            {streak > 0 && <span className="streak" title="Days in a row with a Story"> 🔥 {streak}-day streak</span>}
          </p>
        </div>
      </header>

      <div className="row">
        {mine && <Link href="/search" className="btn">Post a song</Link>}
        <Link href={`/u/${profile.username}/wrapped`} className="btn ghost">Wrapped</Link>
        <ProfileActions username={profile.username} />
      </div>

      <DnaBars genres={stories.map((s) => s.genre)} />

      <h2>Stories</h2>
      {stories.length === 0 ? (
        <div className="empty">
          <p>{mine ? "You have not posted yet." : "No Stories yet."}</p>
          {mine && <Link href="/search" className="btn">Post your first song</Link>}
        </div>
      ) : (
        <ul className="list">
          {stories.map((s) => (
            <li key={s.id} className="item">
              {s.art_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.art_url} alt="" width={56} height={56} />
              ) : (
                <span />
              )}
              <div>
                <div className="title"><Link href={`/song/${s.song_id}`} style={{ color: "inherit", textDecoration: "none" }}>{s.title}</Link></div>
                <div className="sub">{s.artist}</div>
              </div>
              <div className="extra">
                {s.note && <p className="note">{s.note}</p>}
                {s.preview_url && <audio controls preload="none" src={s.preview_url} />}
                <StoryFooter storyId={s.id} />
                {mine && <DeleteStory id={s.id} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
