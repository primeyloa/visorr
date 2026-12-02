import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdminFlag } from "./rules";

/** Is this user an admin? Reads their own profile row under their own session (no service key). False on any error. */
export async function viewerIsAdmin(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await supabase.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  return isAdminFlag(data?.is_admin);
}
