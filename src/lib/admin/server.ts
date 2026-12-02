import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdminFlag } from "./rules";

/** Is the signed-in caller an admin? Asks my_is_admin() (0014), which only ever answers for the caller. False on any error. */
export async function viewerIsAdmin(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.rpc("my_is_admin");
  return isAdminFlag(data);
}
