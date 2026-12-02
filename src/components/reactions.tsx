"use client";

import Link from "next/link";
import { useState } from "react";
import { applyReaction } from "@/lib/social/react";
import { Flame, Heart, PartyPopper, Droplet, type LucideIcon } from "lucide-react";
import { KINDS, type Kind, type Social } from "@/lib/social/constants";
import s from "./social.module.css";

const ICON: Record<Kind, LucideIcon> = { fire: Flame, heart: Heart, cry: Droplet, dance: PartyPopper };

type Props = {
  storyId: string;
  social: Social;
  onChange: (next: Pick<Social, "counts" | "mine">) => void;
};

/** One reaction per user per Story. Tap the lit one to remove it, tap another to switch. */
export default function Reactions({ storyId, social, onChange }: Props) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function tap(kind: Kind) {
    if (busy) return;
    setBusy(true);
    setError("");
    const prev = { counts: social.counts, mine: social.mine };
    const { counts, mine } = applyReaction(social.counts, prev.mine, kind);
    onChange({ counts, mine });
    try {
      const res = await fetch("/api/reactions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ story_id: storyId, kind }),
      });
      if (!res.ok) throw new Error();
    } catch {
      onChange(prev);
      setError("Could not save your reaction. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {KINDS.map((k) => {
        const n = social.counts[k] ?? 0;
        const lit = social.mine === k;
        const Icon = ICON[k];
        const label = `${k} reaction, ${n}`;
        return social.signedIn ? (
          <button key={k} type="button" className={`${s.react} ${lit ? s.lit : ""}`} aria-pressed={lit} aria-label={label} onClick={() => tap(k)}>
            <Icon aria-hidden="true" className={s.ico} strokeWidth={2} />
            <span className={s.n}>{n}</span>
          </button>
        ) : (
          <Link key={k} href="/login" className={s.react} aria-label={`${label}. Log in to react`} title="Log in to react">
            <Icon aria-hidden="true" className={s.ico} strokeWidth={2} />
            <span className={s.n}>{n}</span>
          </Link>
        );
      })}
      {error && <p className={s.err} role="alert">{error}</p>}
    </>
  );
}
