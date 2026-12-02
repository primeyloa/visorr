import { createClient as createAnon } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { readSnapshot, type Snapshot } from "./share";

export type Shared = { snap: Snapshot; updatedAt: string };

/** What one person chose to share, by username. null when not shared, hidden, unknown, or on any error. Works signed out. */
export async function loadShared(username: string): Promise<Shared | null> {
  const anon = createAnon(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { data, error } = await anon.rpc("shared_taste", { p_username: username });
  if (error) {
    console.error("shared_taste failed", error.code); // also the case before 0017 is run
    return null;
  }
  const row = (data as { data: unknown; updated_at: string }[] | null)?.[0];
  const snap = row ? readSnapshot(row.data) : null;
  return snap && row ? { snap, updatedAt: row.updated_at } : null;
}

/** The signed-in user's own snapshot (RLS: own row). */
export async function loadMine(userId: string): Promise<Shared | null> {
  const db = await createClient();
  const { data, error } = await db.from("shared_taste_snapshots").select("data, updated_at").eq("user_id", userId).maybeSingle();
  if (error) {
    console.error("own snapshot read failed", error.code);
    return null;
  }
  const snap = data ? readSnapshot(data.data) : null;
  return snap && data ? { snap, updatedAt: data.updated_at as string } : null;
}
