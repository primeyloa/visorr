"use client";

import { useEffect } from "react";
import { parsePlayback, PLAYBACK_KEY } from "@/lib/settings/rules";
import { toggle, type Track } from "./player";

/** Settings > Playback: start the preview when a song page opens. Browsers may block it until the first tap. */
export default function AutoPlay({ track }: { track: Track }) {
  useEffect(() => {
    if (parsePlayback(localStorage.getItem(PLAYBACK_KEY)).autoplay) toggle(track);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.id]);
  return null;
}
