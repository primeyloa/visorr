import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import s from "./notifications.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notifications - Visorr" };

type Row = {
  id: string; kind: "follow" | "reaction" | "comment" | "reply"; created_at: string; read_at: string | null;
  actor: string | null; actor_color: string | null; story_id: string | null; song_id: string | null;
  title: string | null; artist: string | null;
};

const TEXT: Record<Row["kind"], string> = {
  follow: "followed you",
  reaction: "reacted to your Story",
  comment: "commented on your Story",
  reply: "replied to your comment on",
};

function ago(iso: string): string {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
}

export default async function Notifications() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.rpc("notifications_list", { p_limit: 50 });
  if (error) {
    console.error("notifications_list failed", error);
    return (
      <div>
        <h1>Notifications</h1>
        <p className="error-text">Could not load notifications. Try again.</p>
      </div>
    );
  }
  const rows = (data ?? []) as Row[];
  // Mark read after the list is loaded, so this view still shows what was new.
  if (rows.some((r) => !r.read_at)) {
    const { error: e2 } = await supabase.rpc("notifications_mark_read");
    if (e2) console.error("notifications_mark_read failed", e2);
  }

  return (
    <div>
      <h1>Notifications</h1>
      {rows.length === 0 ? (
        <p className="muted">Nothing yet. Post a song and follow some people.</p>
      ) : (
        <ul className={s.list}>
          {rows.map((r) => (
            <li key={r.id} className={`${s.item} ${r.read_at ? "" : s.unread}`}>
              <span className="avatar sm" style={{ background: r.actor_color ?? "#a78bfa" }}>{(r.actor ?? "?")[0].toUpperCase()}</span>
              <div>
                <div>
                  {r.actor ? <Link href={`/u/${r.actor}`}>@{r.actor}</Link> : "Someone"} {TEXT[r.kind]}
                  {r.song_id && <> <Link href={`/song/${r.song_id}`}>{r.title}</Link></>}
                </div>
                <div className="muted">{ago(r.created_at)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
