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
  if (!user) return <p>Please <a href="/login">log in</a> to see stories.</p>;

  const { data, error } = await supabase
    .from("stories")
    .select("id, note, created_at, songs(title, artist, art_url, preview_url)")
    .order("created_at", { ascending: false })
    .limit(50)
    .overrideTypes<Row[], { merge: false }>();
  if (error) return <p>Could not load feed: {error.message}</p>;

  return (
    <div>
      <h1>Feed</h1>
      {data.length === 0 && <p>No stories yet. Search a song and post one.</p>}
      <ul>
        {data.map((s) => (
          <li key={s.id}>
            {s.songs?.art_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.songs.art_url} alt="" width={56} height={56} />
            )}
            <span>{s.songs?.title} - {s.songs?.artist}</span>
            {s.songs?.preview_url && <audio controls preload="none" src={s.songs.preview_url} />}
            {s.note && <em>{s.note}</em>}
          </li>
        ))}
      </ul>
    </div>
  );
}
