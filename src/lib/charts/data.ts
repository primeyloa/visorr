import { createClient as createAnon } from "@supabase/supabase-js";

export type ChartSong = {
  rank: number; prev_rank: number | null; plays: number; song_id: string; title: string; artist: string; art_url: string | null;
};
export type ChartArtist = { rank: number; prev_rank: number | null; plays: number; artist: string; art_url: string | null };
export type Prompt = { day: string; text: string; answer_count: number };
export type PromptAnswer = {
  username: string; color: string | null; note: string | null; created_at: string;
  song_id: string; title: string; artist: string; art_url: string | null; preview_url: string | null;
};

// Anon client: charts and prompts are public reads (RPCs), signed out too.
const anon = () =>
  createAnon(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

/** Throws on a database error so the page shows the error state, not a fake empty chart. */
export async function loadChartSongs(): Promise<ChartSong[]> {
  const { data, error } = await anon().rpc("chart_songs", { p_days: 7, p_limit: 20 });
  if (error) {
    console.error("chart_songs failed", error);
    throw new Error(error.message);
  }
  return ((data ?? []) as ChartSong[]).map((r) => ({ ...r, plays: Number(r.plays) }));
}

export async function loadChartArtists(): Promise<ChartArtist[]> {
  const { data, error } = await anon().rpc("chart_artists", { p_days: 7, p_limit: 10 });
  if (error) {
    console.error("chart_artists failed", error);
    throw new Error(error.message);
  }
  return ((data ?? []) as ChartArtist[]).map((r) => ({ ...r, plays: Number(r.plays) }));
}

/** The home card is decoration: any failure (or 0008 not run yet) hides it instead of breaking the page. */
export async function loadTodayPrompt(): Promise<Prompt | null> {
  const { data, error } = await anon().rpc("prompt_today");
  if (error) {
    console.error("prompt_today failed", error);
    return null;
  }
  const row = (data as Prompt[] | null)?.[0];
  return row ? { ...row, answer_count: Number(row.answer_count) } : null;
}

export async function loadPromptAnswers(day: string, limit = 50): Promise<PromptAnswer[]> {
  const { data, error } = await anon().rpc("prompt_answers", { p_day: day, p_limit: limit });
  if (error) {
    console.error("prompt_answers failed", day, error);
    throw new Error(error.message);
  }
  return (data ?? []) as PromptAnswer[];
}
