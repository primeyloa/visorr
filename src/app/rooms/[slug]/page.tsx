import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import RoomActions from "@/components/room-actions";
import StoryFooter from "@/components/story-footer";
import { Rail, Tile } from "@/components/media";
import { big } from "@/components/art";
import { getMe } from "@/lib/profile/data";
import { loadRoom, loadRoomFeed, loadRoomMembers, loadRoomSongs } from "@/lib/rooms/data";
import { cleanRoomSlug } from "@/lib/rooms/rules";
import s from "../rooms.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const room = cleanRoomSlug(slug) ? await loadRoom(slug).catch(() => null) : null;
  return { title: room ? `${room.name} on Visorr` : "Room on Visorr" };
}

export default async function RoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!cleanRoomSlug(slug)) notFound(); // exact match only
  const [room, me] = await Promise.all([loadRoom(slug), getMe()]);
  if (!room) notFound();
  const [feed, songs, members] = await Promise.all([loadRoomFeed(slug), loadRoomSongs(slug), loadRoomMembers(slug)]);
  const signedIn = me.state === "ready" || me.state === "new";
  const lead = feed.find((p) => p.art_url) ?? songs.find((t) => t.art_url);

  return (
    <div>
      <section className={`stage ${s.hero}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {lead?.art_url && <img className="bg" src={big(lead.art_url, 300)!} alt="" />}
        <span className="shade" />
        <p className={s.badge}>{room.kind === "genre" ? "Genre room" : room.creator ? `Room by @${room.creator}` : "Room"}</p>
        <h1>{room.name}</h1>
        <p className="muted">{room.member_count} {room.member_count === 1 ? "member" : "members"}</p>
        <RoomActions slug={room.slug} signedIn={signedIn} isMember={room.is_member} isOwner={room.is_owner} isAdmin={me.state === "ready" && me.isAdmin} />
        {room.is_member && <p><Link href={`/search?room=${room.slug}`} className="btn">Post a song into this room</Link></p>}
        {!room.is_member && <p className="muted">Join to post a song here. Anyone can read.</p>}
      </section>

      {songs.length > 0 && (
        <Rail label="Top songs this week">
          {songs.map((t, i) => (
            <Tile key={t.song_id} rank={i + 1} track={{ id: `top-${t.song_id}`, title: t.title, artist: t.artist, art_url: t.art_url, preview_url: t.preview_url }}>
              <span className="meta">{t.plays} {t.plays === 1 ? "Story" : "Stories"}</span>
            </Tile>
          ))}
        </Rail>
      )}

      <h2>Room feed</h2>
      {feed.length === 0 ? (
        <div className="empty">
          <p>No Stories in this room yet.</p>
          {room.is_member && <Link href={`/search?room=${room.slug}`} className="btn">Post the first song</Link>}
        </div>
      ) : (
        <ul className="posts">
          {feed.map((p) => (
            <li key={p.story_id} className="post">
              <Tile track={{ id: p.story_id, title: p.title, artist: p.artist, art_url: p.art_url, preview_url: p.preview_url }} px={600}>
                <Link href={`/song/${p.song_id}`} className="muted">Song page</Link>
                <Link href={`/u/${p.username}`} className="muted">@{p.username}</Link>
                {p.note && <p className="note">{p.note}</p>}
                {signedIn && <StoryFooter storyId={p.story_id} />}
              </Tile>
            </li>
          ))}
        </ul>
      )}

      {members.length > 0 && (
        <>
          <h2>Members</h2>
          <ul className={s.people}>
            {members.map((m) => (
              <li key={m.username}>
                <Link href={`/u/${m.username}`} className={s.person}>
                  <span className="avatar sm" style={{ background: m.color }}>{m.username[0].toUpperCase()}</span>
                  @{m.username}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
