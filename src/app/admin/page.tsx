import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/profile/data";
import { createClient } from "@/lib/supabase/server";
import { loadRooms } from "@/lib/rooms/data";
import Remove from "./remove";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin - Visorr", robots: { index: false } };

type StoryRow = { id: string; user_id: string; note: string | null; created_at: string; songs: { title: string; artist: string } | { title: string; artist: string }[] | null };
type CommentRow = { id: string; user_id: string; story_id: string; body: string; created_at: string };

// Admins only. Anyone else gets the same 404 as a page that does not exist, so nobody learns this page is real.
// Uses the admin's own session: removal goes through the existing routes and the policies from 0012 / 0014.
export default async function Admin() {
  const me = await getMe();
  if (me.state === "out") redirect("/login");
  if (me.state !== "ready" || !me.isAdmin) notFound();

  const db = await createClient();
  const [st, cm, rooms] = await Promise.all([
    db.from("stories").select("id,user_id,note,created_at,songs(title,artist)").order("created_at", { ascending: false }).limit(25),
    db.from("comments").select("id,user_id,story_id,body,created_at").order("created_at", { ascending: false }).limit(25),
    loadRooms().catch(() => []),
  ]);
  const stories = (st.data ?? []) as StoryRow[];
  const comments = (cm.data ?? []) as CommentRow[];
  const ids = [...new Set([...stories.map((s) => s.user_id), ...comments.map((c) => c.user_id)])];
  const { data: people } = ids.length ? await db.from("profiles").select("id,username").in("id", ids) : { data: [] };
  const name = new Map(((people ?? []) as { id: string; username: string | null }[]).map((p) => [p.id, p.username ?? "?"]));
  const userRooms = rooms.filter((r) => r.kind === "user").slice(0, 25);
  const song = (s: StoryRow) => (Array.isArray(s.songs) ? s.songs[0] : s.songs);

  return (
    <div className="stack">
      <h1>Admin tools</h1>
      <p className="muted">You can remove Stories, comments and user rooms. Genre rooms cannot be removed. <Link href="/settings">Back to settings</Link></p>
      {(st.error || cm.error) && <p className="error-text">Some lists could not load.</p>}

      <h2>Recent Stories</h2>
      {stories.length === 0 ? <p className="muted">None.</p> : (
        <ul className="stack">
          {stories.map((s) => (
            <li key={s.id} className="glass row" style={{ alignItems: "center", justifyContent: "space-between" }}>
              <span>
                <Link href={`/u/${name.get(s.user_id) ?? ""}`}>@{name.get(s.user_id) ?? "?"}</Link>{" "}
                {song(s) ? `${song(s)!.title} · ${song(s)!.artist}` : "a song"}
                {s.note && <span className="muted"> “{s.note}”</span>}
              </span>
              {s.user_id !== me.id && <Remove kind="story" id={s.id} />}
            </li>
          ))}
        </ul>
      )}

      <h2>Recent comments</h2>
      {comments.length === 0 ? <p className="muted">None.</p> : (
        <ul className="stack">
          {comments.map((c) => (
            <li key={c.id} className="glass row" style={{ alignItems: "center", justifyContent: "space-between" }}>
              <span>@{name.get(c.user_id) ?? "?"}: {c.body}</span>
              {c.user_id !== me.id && <Remove kind="comment" id={c.id} />}
            </li>
          ))}
        </ul>
      )}

      <h2>User rooms</h2>
      {userRooms.length === 0 ? <p className="muted">None.</p> : (
        <ul className="stack">
          {userRooms.map((r) => (
            <li key={r.slug} className="glass row" style={{ alignItems: "center", justifyContent: "space-between" }}>
              <span><Link href={`/rooms/${r.slug}`}>{r.name}</Link> <span className="muted">{r.member_count} members</span></span>
              <Remove kind="room" id={r.slug} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
