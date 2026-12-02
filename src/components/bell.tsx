"use client";

import Link from "next/link";
import { Bell as BellIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import s from "./bell.module.css";

const POLL_MS = 60_000;

// Polls the unread count every 60 s, only while the tab is visible. No realtime channel.
export default function Bell() {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/notifications", { cache: "no-store" });
        if (!r.ok) return; // keep the last number; the bell is decoration
        const j = await r.json();
        if (alive) setUnread(Number(j.unread) || 0);
      } catch {
        /* offline: try again next tick */
      }
    };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const start = () => { stop(); void load(); timer = setInterval(load, POLL_MS); };
    const onVis = () => (document.visibilityState === "visible" ? start() : stop());
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    return () => { alive = false; stop(); document.removeEventListener("visibilitychange", onVis); };
  }, [pathname]); // also refresh after navigation (opening /notifications clears the count)

  return (
    <Link href="/notifications" className={s.bell} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
      <BellIcon aria-hidden="true" strokeWidth={1.9} />
      {unread > 0 && <span className={s.badge}>{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );
}
