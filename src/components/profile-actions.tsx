import Link from "next/link";
import { createClient as createAnon } from "@supabase/supabase-js";
import { getMe } from "@/lib/profile/data";
import { createClient } from "@/lib/supabase/server";
import FollowButton from "./follow-button";
import s from "./social.module.css";

/** Follow button, follower counts and "Monster with me" for a profile. Counts are public. */
export default async function ProfileActions({ username }: { username: string }) {
  const anon = createAnon(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const [me, counts] = await Promise.all([getMe(), anon.rpc("follow_counts", { p_username: username })]);
  if (counts.error) console.error("follow_counts failed", counts.error);
  const row = (counts.data as { followers: number; following: number }[] | null)?.[0];

  const signedIn = me.state === "new" || me.state === "ready";
  const mine = me.state === "ready" && me.username.toLowerCase() === username.toLowerCase();
  let following = false;
  if (signedIn && !mine) {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("id").eq("username", username.toLowerCase()).maybeSingle();
    if (data && (me.state === "ready" || me.state === "new")) {
      const { data: f } = await supabase.from("follows").select("followee_id").eq("follower_id", me.id).eq("followee_id", data.id).maybeSingle();
      following = !!f;
    }
  }

  return (
    <div style={{ width: "100%" }}>
      <FollowButton username={username} initialFollowing={following} signedIn={signedIn} canFollow={!mine && me.state !== "new"}
        followers={Number(row?.followers ?? 0)} following={Number(row?.following ?? 0)} />
      {mine && <Link href="/settings/profile" className={`btn ghost ${s.follow}`}>Edit profile</Link>}
      {me.state === "ready" && !mine && (
        <Link href={`/monster/${me.username}/${username}`} className={`btn ghost ${s.follow}`} style={{ marginLeft: ".5rem" }}>Monster with me</Link>
      )}
    </div>
  );
}
