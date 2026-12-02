import type { Metadata } from "next";
import AutoPlay from "@/components/autoplay";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient as createAnon } from "@supabase/supabase-js";
import { Cover } from "@/components/media";
import PlayInSpotify from "@/components/play-in-spotify";
import StoryFooter from "@/components/story-footer";
import { listenLinks } from "@/lib/odesli";
import s from "./song.module.css";
import { big } from "@/components/art";

export const dynamic = "force-dynamic";

type Row = {
  story_id: string; username: string | null; color: string | null; note: string | null; created_at: string;
  song_id: string; title: string; artist: string; album: string | null; art_url: string | null; preview_url: string | null;
};

// Public read: the RPC works signed out, same as profiles.
async function load(id: string): Promise<Row[]> {
  if (!/^\d{1,12}$/.test(id)) return [];
  const anon = createAnon(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { data, error } = await anon.rpc("song_stories", { p_song_id: id });
  if (error) {
    console.error("song_stories failed", id, error);
    throw new Error(error.message);
  }
  return (data ?? []) as Row[];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const rows = await load(id).catch(() => []);
  return { title: rows[0] ? `${rows[0].title} by ${rows[0].artist} on Visorr` : "Song on Visorr" };
}

export default async function SongPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await load(id);
  if (!rows.length) notFound();
  const song = rows[0];
  const links = await listenLinks(id);

  return (
    <div>
      <AutoPlay track={{ id: song.song_id, title: song.title, artist: song.artist, art_url: song.art_url, preview_url: song.preview_url }} />
      <section className="stage m-hero song-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {song.art_url && <img className="bg" src={big(song.art_url, 300)!} alt="" />}
        <span className="shade" />
        <div>
          <p className="who">{rows.length} {rows.length === 1 ? "Story" : "Stories"}</p>
          <h1>{song.title}</h1>
          <p className="song-by">{song.artist}{song.album ? ` · ${song.album}` : ""}</p>
          <PlayInSpotify title={song.title} artist={song.artist} />
        </div>
        <Cover track={{ id: song.song_id, title: song.title, artist: song.artist, art_url: song.art_url, preview_url: song.preview_url }} px={1000} />
      </section>

      {links && (
        <div className={s.links}>
          {links.spotify && <a className="btn ghost" href={links.spotify} target="_blank" rel="noopener noreferrer">Open in Spotify</a>}
          {links.apple && <a className="btn ghost" href={links.apple} target="_blank" rel="noopener noreferrer">Open in Apple Music</a>}
          {links.youtube && <a className="btn ghost" href={links.youtube} target="_blank" rel="noopener noreferrer">Open in YouTube</a>}
          {!links.spotify && !links.apple && !links.youtube && links.page && (
            <a className="btn ghost" href={links.page} target="_blank" rel="noopener noreferrer">More ways to listen</a>
          )}
        </div>
      )}

      <h2>Who posted it</h2>
      <ul className="list">
        {rows.map((r) => (
          <li key={r.story_id} className="item" style={{ gridTemplateColumns: "1fr" }}>
            <div className="extra">
              {r.username ? (
                <Link href={`/u/${r.username}`} className={s.who}>
                  <span className="avatar sm" style={{ background: r.color ?? "#a78bfa" }}>{r.username[0].toUpperCase()}</span>
                  @{r.username}
                  <span className={s.when}>{new Date(r.created_at).toLocaleDateString("en", { month: "short", day: "numeric" })}</span>
                </Link>
              ) : (
                <span className={s.who}>Someone</span>
              )}
              {r.note && <p className="note">{r.note}</p>}
              <StoryFooter storyId={r.story_id} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
