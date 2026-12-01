import type { Metadata } from "next";
import Link from "next/link";
import { loadPromptAnswers, loadTodayPrompt } from "@/lib/charts/data";
import PromptCard from "@/components/prompt-card";
import { getMe, loadStreak } from "@/lib/profile/data";
import s from "./prompt.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Daily prompt on Visorr" };

export default async function PromptPage() {
  const [prompt, me] = await Promise.all([loadTodayPrompt(), getMe()]);
  if (!prompt) {
    return (
      <div>
        <h1>Daily prompt</h1>
        <div className="empty">
          <p>No prompt today. Check back tomorrow.</p>
          <Link href="/charts" className="btn">See the weekly charts</Link>
        </div>
      </div>
    );
  }
  const [answers, streak] = await Promise.all([
    loadPromptAnswers(prompt.day), // throws -> error page
    me.state === "ready" ? loadStreak(me.username) : Promise.resolve(0),
  ]);
  return (
    <div>
      <h1>Daily prompt</h1>
      <PromptCard prompt={prompt} streak={streak} />
      <h2>Answers</h2>
      {answers.length === 0 ? (
        <div className="empty"><p>No answers yet. Yours could be first.</p></div>
      ) : (
        <ul className={s.list}>
          {answers.map((a) => (
            <li key={`${a.username}-${a.song_id}`} className={s.item}>
              <Link href={`/song/${a.song_id}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {a.art_url ? <img className={s.art} src={a.art_url} alt="" width={56} height={56} /> : <span className={s.art} />}
              </Link>
              <div>
                <Link href={`/song/${a.song_id}`} className={s.title}>{a.title}</Link>
                <div className={s.sub}>{a.artist}</div>
                {a.note && <p className="note">{a.note}</p>}
                <Link href={`/u/${a.username}`} className={s.who}>
                  <span className={s.dot} style={{ background: a.color ?? "#a78bfa" }}>{a.username[0].toUpperCase()}</span>
                  {a.username}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
