import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  note: string | null;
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
    .select("id, note, created_at, songs(title, artist, art_url, preview_url)")
    .order("created_at", { ascending: false })
    .limit(50)
    .overrideTypes<Row[], { merge: false }>();
  if (error) {
    console.error("feed load failed", error);
    return <div className="error">Could not load the feed. Please try again.</div>;
  }

  return (
    <div>
      <h1>Feed</h1>
      {data.length === 0 ? (
        <div className="empty">
          <p>No stories yet.</p>
          <Link href="/search" className="btn">Search a song and post one</Link>
        </div>
      ) : (
        <ul className="list">
          {data.map((s) => (
            <li key={s.id} className="item">
              {s.songs?.art_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.songs.art_url} alt="" width={56} height={56} />
              ) : (
                <span />
              )}
              <div>
                <div className="title">{s.songs?.title}</div>
                <div className="sub">{s.songs?.artist}</div>
              </div>
              {(s.songs?.preview_url || s.note) && (
                <div className="extra">
                  {s.note && <p className="note">{s.note}</p>}
                  {s.songs?.preview_url && <audio controls preload="none" src={s.songs.preview_url} />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
