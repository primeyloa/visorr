"use client";

import { MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Social } from "@/lib/social/constants";
import Comments from "./comments";
import Reactions from "./reactions";
import s from "./social.module.css";

// Footers on one page ask for their numbers together: one request per tick, not one per Story.
type Waiter = (v: Social | null) => void;
let queue = new Map<string, Waiter[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

function fetchSocial(id: string): Promise<Social | null> {
  return new Promise((resolve) => {
    queue.set(id, [...(queue.get(id) ?? []), resolve]);
    if (timer) return;
    timer = setTimeout(async () => {
      const batch = queue;
      queue = new Map();
      timer = null;
      const ids = [...batch.keys()];
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100);
        let data: Record<string, Social> | null = null;
        try {
          const res = await fetch(`/api/social?ids=${chunk.join(",")}`);
          if (res.ok) data = await res.json();
        } catch {
          data = null;
        }
        chunk.forEach((cid) => batch.get(cid)?.forEach((w) => w(data?.[cid] ?? null)));
      }
    }, 20);
  });
}

const EMPTY: Social = { counts: {}, comments: 0, mine: null, signedIn: false };

/** Reactions and a comment count under a Story. Shows zeros while loading and if the load fails. */
export default function StoryFooter({ storyId }: { storyId: string }) {
  const [social, setSocial] = useState<Social>(EMPTY);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  async function removeStory() {
    if (!confirm("Remove this Story for everyone?")) return;
    const res = await fetch(`/api/stories/${storyId}`, { method: "DELETE" });
    if (res.ok) router.refresh();
    else alert("Could not remove");
  }

  useEffect(() => {
    let live = true;
    void fetchSocial(storyId).then((v) => {
      if (!live) return;
      if (v) setSocial(v);
    });
    return () => { live = false; };
  }, [storyId]);

  const onCount = useCallback((n: number) => setSocial((p) => ({ ...p, comments: n })), []);
  const n = social.comments;

  return (
    <div className={s.footer}>
      <div className={s.bar}>
        <Reactions storyId={storyId} social={social} onChange={(c) => setSocial((p) => ({ ...p, ...c }))} />
        <button type="button" className={s.toggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <MessageCircle aria-hidden="true" className={s.ico} strokeWidth={2} />
          <span>{n === 0 ? "Comment" : n === 1 ? "1 comment" : `${n} comments`}</span>
        </button>
        {social.admin && <button type="button" className="danger" onClick={removeStory}>Remove</button>}
      </div>
      {open && <Comments storyId={storyId} signedIn={social.signedIn} onCount={onCount} />}
    </div>
  );
}
