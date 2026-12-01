"use client";

import Link from "next/link";
import { useState } from "react";
import s from "./social.module.css";

type Props = { username: string; initialFollowing: boolean; signedIn: boolean; followers: number; following: number; canFollow: boolean };

/** Follow / unfollow plus the follower and following counts. */
export default function FollowButton({ username, initialFollowing, signedIn, followers: f0, following, canFollow }: Props) {
  const [on, setOn] = useState(initialFollowing);
  const [followers, setFollowers] = useState(f0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError("");
    const next = !on;
    setOn(next);
    setFollowers((n) => Math.max(0, n + (next ? 1 : -1)));
    try {
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, follow: next }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setOn(!next);
      setFollowers((n) => Math.max(0, n + (next ? -1 : 1)));
      setError("Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className={s.counts}>
        <span><b>{followers}</b> {followers === 1 ? "follower" : "followers"}</span>
        <span><b>{following}</b> following</span>
      </p>
      {canFollow && (
        signedIn ? (
          <button type="button" onClick={toggle} disabled={busy} aria-pressed={on} className={`${s.follow} ${on ? s.on : ""}`}>
            {on ? "Following ✓" : "Follow"}
          </button>
        ) : (
          <Link href="/login" className={`btn ${s.follow}`}>Log in to follow</Link>
        )
      )}
      {error && <span className={s.err} role="alert">{error}</span>}
    </>
  );
}
