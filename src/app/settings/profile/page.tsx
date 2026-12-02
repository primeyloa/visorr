import { redirect } from "next/navigation";
import { getMe } from "@/lib/profile/data";
import { createClient } from "@/lib/supabase/server";
import { formatDate, renameStatus } from "@/lib/profile/rename";
import { linkState } from "@/lib/spotify/api";
import { notice } from "@/lib/spotify/pure";
import RenameForm from "./form";
import Details from "./details";
import SpotifyLink from "./spotify-link";

export const dynamic = "force-dynamic";

export default async function EditProfile({ searchParams }: { searchParams: Promise<{ spotify?: string }> }) {
  const me = await getMe();
  if (me.state === "out") redirect("/login");
  if (me.state === "new") redirect("/welcome");
  if (me.state === "error") return <div className="error">Could not load your profile. Refresh to try again.</div>;

  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("username_changed_at, color, fav_genres, bio").eq("id", me.id).maybeSingle();
  if (error) {
    console.error("rename status read failed", error);
    return <div className="error">Could not load your profile. Refresh to try again.</div>;
  }
  const st = renameStatus(me.username, data?.username_changed_at, new Date(), me.isAdmin);
  const [sp, { spotify }] = await Promise.all([linkState(), searchParams]);
  return (
    <div className="stack">
      <RenameForm current={me.username} lockedUntil={st.allowed ? null : formatDate(st.nextAt)} />
      <Details username={me.username} color={data?.color ?? me.color} genres={data?.fav_genres ?? []} bio={data?.bio ?? ""} />
      <SpotifyLink setup={sp.setup} linked={sp.linked} name={sp.name} notice={notice(spotify)} />
    </div>
  );
}
