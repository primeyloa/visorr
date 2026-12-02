import { createClient as createAnon } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { withDefaults, type Settings } from "./rules";

/** The signed-in user's settings, read with their own session (RLS: own row). Defaults when no row or on error. */
export async function loadSettings(userId: string): Promise<Settings> {
  const db = await createClient();
  const { data, error } = await db.from("user_settings").select("*").eq("user_id", userId).maybeSingle();
  if (error) console.error("settings read failed", error.code);
  return withDefaults(data);
}

/** What a profile shows the public. Fails open (shown) if 0015 is not applied yet, so old databases keep working. */
export async function publicPrefs(username: string): Promise<{ showWrapped: boolean; showDna: boolean }> {
  const anon = createAnon(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { data, error } = await anon.rpc("profile_prefs", { p_username: username });
  if (error) {
    console.error("profile_prefs failed", error.code);
    return { showWrapped: true, showDna: true };
  }
  const r = (data as { show_wrapped: boolean; show_dna: boolean }[] | null)?.[0];
  return { showWrapped: r?.show_wrapped !== false, showDna: r?.show_dna !== false };
}
