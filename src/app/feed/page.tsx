import Link from "next/link";
import StoryFooter from "@/components/story-footer";
import { createClient } from "@/lib/supabase/server";
import s from "./feed.module.css";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  user_id: string;
  note: string | null;
  memo_path: string | null;
  created_at: string;
  songs: { id: string; title: string; artist: string; art_url: string | null; preview_url: string | null } | null;
};

export default async function Feed({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: rawTab } = await searchParams;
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

  // Who you follow decides the default tab: Following if anyone, else Everyone.
  const { data: fl, error: flError } = await supabase.from("follows").select("followee_id").eq("follower_id", user.id).limit(1000);
  if (flError) console.error("follows load failed", flError);
  const followIds = (fl ?? []).map((f) => f.followee_id as string);
  const tab = rawTab === "everyone" || rawTab === "following" ? rawTab : followIds.length ? "following" : "everyone";

  let query = supabase
    .from("stories")
    .select("id, user_id, note, memo_path, created_at, songs(id, title, artist, art_url, preview_url)")
    .order("created_at", { ascending: false })
    .limit(50);
  if (tab === "following") query = query.in("user_id", followIds.length ? followIds : ["00000000-0000-0000-0000-000000000000"]);
  const { data, error } = await query.overrideTypes<Row[], { merge: false }>();
  if (error) {
    console.error("feed load failed", error);
    return <div className="error">Could not load the feed. Please try again.</div>;
  }

  const names = new Map<string, { username: string; color: string }>();
  const uids = [...new Set(data.map((r) => r.user_id))];
  if (uids.length) {
    const { data: ps } = await supabase.from("profiles").select("id, username, color").in("id", uids);
    ps?.forEach((p) => p.username && names.set(p.id, { username: p.username, color: p.color }));
  }

  // "Find people": the newest users you do not follow yet.
  let people: { username: string; color: string }[] = [];
  if (tab === "following" && data.length === 0) {
    const { data: nu } = await supabase.rpc("newest_users", { p_limit: 15 });
    const me = await supabase.from("profiles").select("username").eq("id", user.id).maybeSingle();
    const mine = me.data?.username?.toLowerCase();
    people = ((nu ?? []) as { username: string; color: string }[]).filter((p) => p.username.toLowerCase() !== mine).slice(0, 5);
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
      <h1>Feed</h1>
      <div className={s.tabs} role="tablist" aria-label="Feed">
        <Link href="/feed?tab=following" className={`${s.tab} ${tab === "following" ? s.active : ""}`} aria-current={tab === "following" ? "page" : undefined}>Following</Link>
        <Link href="/feed?tab=everyone" className={`${s.tab} ${tab === "everyone" ? s.active : ""}`} aria-current={tab === "everyone" ? "page" : undefined}>Everyone</Link>
      </div>
      {data.length === 0 ? (
        tab === "following" ? (
          <div className="empty">
            <p>{followIds.length ? "The people you follow have not posted yet." : "Follow people to fill this feed."}</p>
            {people.length > 0 && (
              <>
                <p>Find people. These joined most recently:</p>
                <ul className={s.people}>
                  {people.map((p) => (
                    <li key={p.username} className={s.person}>
                      <Link href={`/u/${p.username}`}>
                        <span className="avatar sm" style={{ background: p.color }}>{p.username[0].toUpperCase()}</span>
                        @{p.username}
                      </Link>
                      <Link href={`/u/${p.username}`} className="btn ghost">Follow</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p><Link href="/feed?tab=everyone" className="btn ghost">See everyone</Link></p>
          </div>
        ) : (
          <div className="empty">
            <p>No stories yet. Be the first.</p>
            <Link href="/search" className="btn">Search a song and post one</Link>
          </div>
        )
      ) : (
        <ul className="list">
          {data.map((st) => (
            <li key={st.id} className="item">
              {st.songs?.art_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={st.songs.art_url} alt="" width={56} height={56} />
              ) : (
                <span />
              )}
              <div>
                <div className="title">
                  {st.songs ? <Link href={`/song/${st.songs.id}`} className={s.titlelink}>{st.songs.title}</Link> : null}
                </div>
                <div className="sub">{st.songs?.artist}</div>
                {names.get(st.user_id) && (
                  <Link href={`/u/${names.get(st.user_id)!.username}`} className={s.by}>
                    <span className="avatar sm" style={{ background: names.get(st.user_id)!.color }}>{names.get(st.user_id)!.username[0].toUpperCase()}</span>
                    @{names.get(st.user_id)!.username}
                  </Link>
                )}
              </div>
              <div className="extra">
                  {st.note && <p className="note">{st.note}</p>}
                  {st.memo_path && memoUrls.get(st.memo_path) && (
                    <div className="memo"><span>Voice graft</span><audio controls preload="none" src={memoUrls.get(st.memo_path)} /></div>
                  )}
                  {st.songs?.preview_url && <audio controls preload="none" src={st.songs.preview_url} />}
                  <StoryFooter storyId={st.id} />
                </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
