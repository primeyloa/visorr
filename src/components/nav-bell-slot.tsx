import { createClient } from "@/lib/supabase/server";
import Bell from "./bell";

// Slot owned by slice S3. Shown only when signed in, so signed-out visitors never poll.
export default async function NavBellSlot() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? <Bell /> : null;
}
