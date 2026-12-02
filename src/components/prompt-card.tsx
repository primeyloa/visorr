import Link from "next/link";
import type { Prompt } from "@/lib/charts/data";
import s from "./prompt-card.module.css";

export default function PromptCard({ prompt, streak, big = false }: { prompt: Prompt; streak: number; big?: boolean }) {
  const n = prompt.answer_count;
  return (
    <section className={big ? `${s.card} ${s.big}` : s.card} aria-label="Today's prompt">
      <div className={s.top}>
        <span className={s.label}>Today&apos;s prompt</span>
        {streak > 0 && <span className={s.flame} title="Your streak">🔥 {streak}</span>}
      </div>
      <p className={s.text}>{prompt.text}</p>
      <div className={s.actions}>
        <Link href={`/search?prompt=${prompt.day}`} className="btn">Answer with a song</Link>
        <Link href={`/hum?prompt=${prompt.day}`} className="btn ghost">Answer by humming</Link>
      </div>
      <Link href="/prompt" className={s.more}>
        {n === 0 ? "Be the first to answer" : `${n} ${n === 1 ? "person has" : "people have"} answered. See them`}
      </Link>
    </section>
  );
}
