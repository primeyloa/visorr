import { redirect } from "next/navigation";
import { getMe } from "@/lib/profile/data";
import { createClient } from "@/lib/supabase/server";
import { formatDate, renameStatus } from "@/lib/profile/rename";
import RenameForm from "./form";

export const dynamic = "force-dynamic";

export default async function EditProfile() {
  const me = await getMe();
  if (me.state === "out") redirect("/login");
  if (me.state === "new") redirect("/welcome");
  if (me.state === "error") return <div className="error">Could not load your profile. Refresh to try again.</div>;

  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("username_changed_at").eq("id", me.id).maybeSingle();
  if (error) {
    console.error("rename status read failed", error);
    return <div className="error">Could not load your profile. Refresh to try again.</div>;
  }
  const st = renameStatus(me.username, data?.username_changed_at, new Date(), me.isAdmin);
  return <RenameForm current={me.username} lockedUntil={st.allowed ? null : formatDate(st.nextAt)} />;
}
