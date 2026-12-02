import { createClient as createAnon } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isAdminFlag, missingAdminColumn } from "@/lib/admin/rules";

export { USERNAME_RE, GENRES, COLORS } from "./constants";

export type PublicProfile = {
  username: string; color: string; bio: string | null; fav_genres: string[]; created_at: string; story_count: number;
};
export type ProfileStory = {
  id: string; note: string | null; created_at: string; song_id: string; title: string; artist: string;
  art_url: string | null; preview_url: string | null; genre: string | null;
};

// Anon client: profile pages are public (signed-out visitors, share links).
const anon = () =>
  createAnon(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

/** null when the user does not exist. Throws on a database error. */
export async function loadProfile(username: string): Promise<PublicProfile | null> {
  const { data, error } = await anon().rpc("profile_public", { p_username: username });
  if (error) {
    console.error("profile_public failed", username, error);
    throw new Error(error.message);
  }
  const row = (data as PublicProfile[] | null)?.[0];
  return row ? { ...row, story_count: Number(row.story_count) } : null;
}

export async function loadStories(username: string, limit = 60): Promise<ProfileStory[]> {
  const { data, error } = await anon().rpc("user_stories_public", { p_username: username, p_limit: limit });
  if (error) {
    console.error("user_stories_public failed", username, error);
    throw new Error(error.message);
  }
  return (data ?? []) as ProfileStory[];
}

/** Streak is decoration: a failure shows 0, not an error page. */
export async function loadStreak(username: string): Promise<number> {
  const { data, error } = await anon().rpc("user_streak", { p_username: username });
  if (error) {
    console.error("user_streak failed", username, error);
    return 0;
  }
  return Number(data) || 0;
}

export type Me =
  | { state: "out" }
  | { state: "error" }
  | { state: "new"; id: string } // signed in, no username yet
  | { state: "ready"; id: string; username: string; color: string; isAdmin: boolean };

/** The signed-in viewer. "error" means the profile could not be read: callers must not redirect on it. */
export async function getMe(): Promise<Me> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { state: "out" };
  let { data, error } = await supabase.from("profiles").select("username, color, is_admin").eq("id", user.id).maybeSingle();
  if (missingAdminColumn(error)) {
    // Migration 0012 not run yet: read without the admin flag.
    ({ data, error } = await supabase.from("profiles").select("username, color").eq("id", user.id).maybeSingle());
  }
  if (error) {
    console.error("profile read failed", error);
    return { state: "error" };
  }
  if (!data?.username) return { state: "new", id: user.id };
  return { state: "ready", id: user.id, username: data.username, color: data.color ?? "#a78bfa", isAdmin: isAdminFlag((data as { is_admin?: unknown }).is_admin) };
}
