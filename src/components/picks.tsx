"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Rail, Tile } from "@/components/media";
import type { Pick } from "@/lib/suggest/reasons";

/** Small line under a pick that says why it is there. */
export function ReasonChip({ reason }: { reason?: { label: string } }) {
  return reason ? <span className="reason-chip" title={reason.label}>{reason.label}</span> : null;
}

/** Shown when Spotify is linked but the link lacks the recently-played scope. */
export function RelinkNote() {
  return (
    <p className="muted relink">
      One-time step: <a href="/api/spotify/login">Re-link to improve picks</a>. It adds read-only access to what you played recently.
    </p>
  );
}

type Data = { picks: Pick[]; personal: boolean; relink?: boolean };

/** One "For you" rail. Signed-out and generic results show nothing here: those pages keep their own rails. */
export function ForYouRail({ label = "For you" }: { label?: string }) {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    fetch("/api/suggest").then((r) => r.json()).then(setD).catch(() => {});
  }, []);
  if (!d?.personal || !d.picks?.length) return null;
  return (
    <>
      <Rail label={label}>
        {d.picks.map((s) => (
          <Tile key={s.id} track={s}>
            <ReasonChip reason={s.reason} />
            <Link className="meta" href={`/search?q=${encodeURIComponent(`${s.title} ${s.artist}`.slice(0, 100))}`}>Post this</Link>
          </Tile>
        ))}
      </Rail>
      {d.relink && <RelinkNote />}
    </>
  );
}
