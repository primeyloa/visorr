import { createClient } from "@/lib/supabase/server";
import { viewerIsAdmin } from "@/lib/admin/server";
import { KINDS, type Kind, type Social } from "./constants";

/** Reaction counts, comment count and the viewer's own reaction for up to 100 Stories. Works signed out. */
export async function loadSocial(ids: string[]): Promise<Record<string, Social>> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.rpc("story_social", { p_ids: ids });
  if (error) throw new Error(error.message);
  const admin = user ? await viewerIsAdmin(supabase, user.id) : false;
  const out: Record<string, Social> = {};
  for (const id of ids) out[id] = { counts: {}, comments: 0, mine: null, signedIn: !!user, admin };
  for (const r of (data ?? []) as { story_id: string; kind: string | null; n: number; comments: number }[]) {
    const o = out[r.story_id];
    if (!o) continue;
    o.comments = r.comments;
    if (r.kind && (KINDS as readonly string[]).includes(r.kind)) o.counts[r.kind as Kind] = r.n;
  }
  if (user && ids.length) {
    const { data: mine, error: e2 } = await supabase.from("reactions").select("story_id, kind").eq("user_id", user.id).in("story_id", ids);
    if (e2) throw new Error(e2.message);
    for (const m of mine ?? []) if (out[m.story_id]) out[m.story_id].mine = m.kind as Kind;
  }
  return out;
}
