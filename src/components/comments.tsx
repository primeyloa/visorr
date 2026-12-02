"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { showRemove } from "@/lib/admin/rules";
import { MAX_COMMENT } from "@/lib/social/constants";
import s from "./social.module.css";
import EmojiInput from "@/components/emoji-input";

type C = { id: string; parent_id: string | null; body: string; created_at: string; mine: boolean; username: string; color: string };

function ago(iso: string) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  return `${Math.floor(m / 1440)}d`;
}

/** Comments for one Story with one reply level. Loads when opened. */
export default function Comments({ storyId, signedIn, onCount }: { storyId: string; signedIn: boolean; onCount: (n: number) => void }) {
  const [list, setList] = useState<C[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [tick, setTick] = useState(0); // bump to reload
  const reload = () => setTick((n) => n + 1);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    fetch(`/api/comments?story_id=${storyId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((d: { comments: C[]; admin?: boolean }) => {
        if (!live) return;
        setAdmin(d.admin === true);
        setList(d.comments);
        onCount(d.comments.length);
      })
      .catch(() => {
        if (!live) return;
        setError("Could not load comments.");
        setList([]);
      });
    return () => { live = false; };
  }, [signedIn, storyId, onCount, tick]);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ story_id: storyId, body, parent_id: replyTo }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not post");
      setText("");
      setReplyTo(null);
      reload(); // shows the new comment with the real name
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm(admin ? "Remove this comment?" : "Delete this comment?")) return;
    setError("");
    const res = await fetch(`/api/comments?id=${id}`, { method: "DELETE" });
    if (!res.ok) return setError("Could not delete.");
    reload();
  }

  if (!signedIn) {
    return (
      <div className={s.comments}>
        <p className={s.hint}><Link href="/login">Log in</Link> to read and write comments.</p>
      </div>
    );
  }
  if (list === null) return <div className={s.comments}><p className={s.hint}>Loading…</p></div>;

  const tops = list.filter((c) => !c.parent_id);
  const repliesOf = (id: string) => list.filter((c) => c.parent_id === id);
  const one = (c: C, canReply: boolean) => (
    <li key={c.id} className={s.c}>
      <span className="avatar sm" style={{ background: c.color }}>{c.username[0].toUpperCase()}</span>
      <div>
        <Link href={`/u/${c.username}`} className={s.who}>@{c.username}</Link>
        <span className={s.when}>{ago(c.created_at)}</span>
        <p className={s.body}>{c.body}</p>
        <div className={s.acts}>
          {canReply && <button type="button" className={s.link} onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>Reply</button>}
          {c.mine && <button type="button" className={s.link} onClick={() => remove(c.id)}>Delete</button>}
          {showRemove(admin, c.mine) && <button type="button" className={s.link} onClick={() => remove(c.id)}>Remove</button>}
        </div>
        {canReply && repliesOf(c.id).length > 0 && <ul className={s.replies}>{repliesOf(c.id).map((r) => one(r, false))}</ul>}
      </div>
    </li>
  );

  const replying = replyTo ? list.find((c) => c.id === replyTo) : null;
  return (
    <div className={s.comments}>
      {tops.length === 0 ? <p className={s.hint}>No comments yet. Say something nice about this song.</p> : <ul className={s.clist}>{tops.map((c) => one(c, true))}</ul>}
      <form className={s.form} onSubmit={post}>
        {replying && <p className={s.hint} style={{ width: "100%" }}>Replying to @{replying.username} <button type="button" className={s.link} onClick={() => setReplyTo(null)}>Cancel</button></p>}
        <EmojiInput value={text} onValue={setText} maxLength={MAX_COMMENT} placeholder={replying ? "Write a reply" : "Add a comment"} aria-label="Comment" />
        <button type="submit" disabled={busy || !text.trim()}>{busy ? "…" : "Post"}</button>
        <span className={s.count}>{text.length}/{MAX_COMMENT}</span>
      </form>
      {error && <p className={s.err} role="alert">{error}</p>}
    </div>
  );
}
