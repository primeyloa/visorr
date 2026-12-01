import Link from "next/link";
import PromptCard from "./prompt-card";
import { getMe, loadStreak } from "@/lib/profile/data";
import { loadTodayPrompt } from "@/lib/charts/data";

// Slot owned by slice S4: today's prompt card and the charts link.
// The card hides itself when there is no prompt today or the database cannot answer.
export default async function HomeExtras() {
  const [prompt, me] = await Promise.all([loadTodayPrompt(), getMe()]);
  const streak = me.state === "ready" ? await loadStreak(me.username) : 0;
  return (
    <>
      {prompt && <PromptCard prompt={prompt} streak={streak} />}
      <p><Link href="/charts">🏆 See this week&apos;s charts</Link></p>
    </>
  );
}
