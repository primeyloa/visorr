"use client";

import { useEffect, useRef, useState } from "react";
import { pushRecent } from "@/lib/emoji/insert";
import { EMOJI_TABS } from "./emoji-data";

const RECENT_KEY = "visorr.emoji.recent";
const COLS = 6;

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 16) : [];
  } catch {
    return [];
  }
}

/** The popover body. Loaded on demand, so it costs nothing until someone opens it. */
export default function EmojiPanel({ onPick, onClose }: { onPick: (e: string) => void; onClose: () => void }) {
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [tab, setTab] = useState(recent.length ? "recent" : "smileys");
  const [idx, setIdx] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  const list = tab === "recent" ? recent : (EMOJI_TABS.find((t) => t.id === tab)?.list ?? []);
  const tabs = [...(recent.length ? [{ id: "recent", label: "Recent" }] : []), ...EMOJI_TABS];

  useEffect(() => {
    if (first.current) { first.current = false; grid.current?.querySelector<HTMLElement>("button")?.focus(); return; }
    grid.current?.querySelectorAll<HTMLElement>("button")[idx]?.focus();
  }, [idx]);

  function pick(e: string) {
    const next = pushRecent(recent, e);
    setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* storage blocked: no recents */ }
    onPick(e);
  }

  function keys(e: React.KeyboardEvent) {
    const d: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS };
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === "Home") { e.preventDefault(); setIdx(0); return; }
    if (e.key === "End") { e.preventDefault(); setIdx(list.length - 1); return; }
    if (!(e.key in d)) return;
    e.preventDefault();
    setIdx(Math.min(Math.max(idx + d[e.key], 0), list.length - 1));
  }

  return (
    <div className="emo-pop" role="dialog" aria-label="Emoji" onKeyDown={keys}>
      <div className="emo-tabs" role="tablist" aria-label="Emoji groups">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="emo-tab" onClick={() => { setTab(t.id); setIdx(0); }}>{t.label}</button>
        ))}
      </div>
      <div className="emo-grid" role="grid" aria-label="Pick an emoji" ref={grid}>
        {list.map((e, i) => (
          <button key={e} type="button" role="gridcell" className="emo" tabIndex={i === idx ? 0 : -1} onClick={() => pick(e)} onFocus={() => setIdx(i)}>{e}</button>
        ))}
      </div>
    </div>
  );
}
