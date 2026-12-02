"use client";

/** Native share sheet on phones, copy link elsewhere (same pattern as the monster Share button). */
export default function ShareTasteButton({ title }: { title: string }) {
  async function share(e: React.MouseEvent<HTMLButtonElement>) {
    const btn = e.currentTarget;
    const url = window.location.href;
    if (navigator.share) { navigator.share({ title, url }).catch(() => {}); return; }
    try { await navigator.clipboard.writeText(url); btn.dataset.done = "1"; setTimeout(() => delete btn.dataset.done, 1800); } catch { window.prompt("Copy this link", url); }
  }
  return <button type="button" className="btn share" onClick={share} aria-label="Share this taste"><span>Share</span><span>Link copied</span></button>;
}
