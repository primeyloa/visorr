import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Tile } from "@/components/media";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  note: string | null;
  memo_path: string | null;
  created_at: string;
  songs: { title: string; artist: string; art_url: string | null; preview_url: string | null } | null;
};

export default async function Feed() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return (
      <div className="empty">
        <p>Log in to see stories.</p>
        <Link href="/login" className="btn">Log in</Link>
      </div>
    );
  }

  const { data, error } = await supabase
    .from("stories")
    .select("id, note, memo_path, created_at, songs(title, artist, art_url, preview_url)")
    .order("created_at", { ascending: false })
    .limit(50)
    .overrideTypes<Row[], { merge: false }>();
  if (error) {
    console.error("feed load failed", error);
    return <div className="error">Could not load the feed. Please try again.</div>;
  }

  // Memos are in a private bucket; the select policy lets signed-in users read attached ones.
  const paths = data.flatMap((s) => (s.memo_path ? [s.memo_path] : []));
  const memoUrls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("memos").createSignedUrls(paths, 3600);
    signed?.forEach((x) => x.path && x.signedUrl && memoUrls.set(x.path, x.signedUrl));
  }

  return (
    <div>
      <header className="page-head"><h1>Feed</h1><p className="muted">Tap a cover to hear it.</p></header>
      {data.length === 0 ? (
        <div className="empty">
          <p>No stories yet.</p>
          <Link href="/search" className="btn">Search a song and post one</Link>
        </div>
      ) : (
        <ul className="posts">
          {data.map((s) => (
            <li key={s.id} className="post">
              {s.songs && (
                <Tile track={{ id: s.id, title: s.songs.title, artist: s.songs.artist, art_url: s.songs.art_url, preview_url: s.songs.preview_url }} px={600}>
                  {s.note && <p className="note">{s.note}</p>}
                  {s.memo_path && memoUrls.get(s.memo_path) && (
                    <span className="memo"><span>Voice graft</span><audio controls preload="none" src={memoUrls.get(s.memo_path)} /></span>
                  )}
                </Tile>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
