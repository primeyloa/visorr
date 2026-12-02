"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  ChevronsLeft, ChevronsRight, Compass, Disc3, FlaskConical, Ghost, Mic, MoonStar, PenLine, Settings, Shield,
  SquarePlus, Tags, Trophy, UserRound, Users, Ellipsis, Headphones, Sparkles, LogIn, type LucideIcon,
} from "lucide-react";
import { activeHref, navGroups } from "@/lib/nav-model";
import LogoutButton from "./logout-button";

export const ICONS: Record<string, LucideIcon> = {
  "/feed": Disc3, "/charts": Trophy, "/genre": Tags, "/rooms": Users,
  "/search": SquarePlus, "/hum": Mic, "/seance": MoonStar, "/prompt": PenLine,
  "/monster": Ghost, "/spotify": Headphones, "/genre/lab": FlaskConical,
};

const KEY = "visorr.nav";
const subscribe = (cb: () => void) => {
  window.addEventListener("visorr-nav", cb);
  return () => window.removeEventListener("visorr-nav", cb);
};
const isMin = () => document.documentElement.dataset.nav === "min";

type Props = {
  signedIn: boolean;
  isNew: boolean;
  username: string | null;
  color: string | null;
  isAdmin: boolean;
  bell: ReactNode;
};

/** Slide a bar under whichever link is active. Pure DOM writes: no state, no re-render. */
function useIndicator(box: React.RefObject<HTMLElement | null>, axis: "x" | "y", deps: unknown[]) {
  useEffect(() => {
    const el = box.current;
    const bar = el?.querySelector<HTMLElement>(":scope > .ind");
    if (!el || !bar) return;
    const place = () => {
      const a = el.querySelector<HTMLElement>("[data-active]");
      if (!a || !a.offsetParent) { bar.style.opacity = "0"; return; }
      bar.style.opacity = "1";
      bar.style.height = axis === "y" ? `${a.offsetHeight}px` : "";
      bar.style.width = axis === "x" ? `${a.offsetWidth}px` : "";
      bar.style.transform = axis === "y" ? `translateY(${a.offsetTop}px)` : `translateX(${a.offsetLeft}px)`;
    };
    place();
    const raf = requestAnimationFrame(() => bar.classList.add("ready"));
    window.addEventListener("resize", place);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", place); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default function NavShell({ signedIn, isNew, username, color, isAdmin, bell }: Props) {
  const pathname = usePathname();
  const min = useSyncExternalStore(subscribe, isMin, () => false);
  const groups = navGroups(signedIn);
  const hrefs = groups.flatMap((g) => g.links.map((l) => l.href));
  const active = activeHref(pathname, hrefs);
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const [sheetAt, setSheetAt] = useState<string | null>(null);
  const menuOpen = menuAt === pathname;
  const sheetOpen = sheetAt === pathname;
  const sideRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useIndicator(sideRef, "y", [active, min]);
  const tabs = ["/feed", "/charts", "/search", "/hum"];
  useIndicator(tabRef, "x", [active]);

  useEffect(() => {
    if (!menuOpen && !sheetOpen) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenuAt(null); setSheetAt(null); } };
    const down = (e: PointerEvent) => {
      if (menuOpen && !menuRef.current?.contains(e.target as Node)) setMenuAt(null);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", down); };
  }, [menuOpen, sheetOpen]);

  useEffect(() => { if (sheetOpen) sheetRef.current?.focus(); }, [sheetOpen]);

  function toggleMin() {
    const next = !min;
    if (next) document.documentElement.dataset.nav = "min"; else delete document.documentElement.dataset.nav;
    try { localStorage.setItem(KEY, next ? "min" : "full"); } catch { /* storage blocked: lasts until reload */ }
    window.dispatchEvent(new Event("visorr-nav"));
  }

  const link = (l: { href: string; label: string }) => {
    const Icon = ICONS[l.href];
    const on = active === l.href;
    return (
      <Link key={l.href} href={l.href} className="nl" aria-label={l.label} title={min ? l.label : undefined} aria-current={on ? "page" : undefined} data-active={on ? "" : undefined}>
        <Icon aria-hidden="true" strokeWidth={1.9} />
        <span className="lbl">{l.label}</span>
      </Link>
    );
  };

  const account = username && (
    <>
      <Link href={`/u/${username}`}><UserRound aria-hidden="true" />Profile</Link>
      <Link href={`/u/${username}/wrapped`}><Sparkles aria-hidden="true" />Wrapped</Link>
      <Link href={`/u/${username}/taste`}><Headphones aria-hidden="true" />My taste</Link>
      <Link href="/settings"><Settings aria-hidden="true" />Settings</Link>
      {isAdmin && <Link href="/admin"><Shield aria-hidden="true" />Admin</Link>}
      <LogoutButton />
    </>
  );

  return (
    <>
      <nav className="nav" aria-label="Main">
        <Link href="/" className="brand" aria-label="Visorr home">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M3 10a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v3c0 6-4.5 11-10 11h-1.5a5 5 0 0 1-4.2-2.3l-1.6-2.5A4 4 0 0 0 8.3 17H6a3 3 0 0 1-3-3z" fill="#ff4d2e" />
          </svg>
          <span className="lbl">Visorr</span>
        </Link>

        <div className="side-links" ref={sideRef}>
          <span className="ind" aria-hidden="true" />
          {groups.map((g) => (
            <div key={g.title} className="grp" role="group" aria-label={g.title}>
              <p className="grp-t" aria-hidden="true">{g.title}</p>
              {g.links.map(link)}
            </div>
          ))}
        </div>

        <div className="side-foot">
          <button type="button" className="min-btn" onClick={toggleMin} aria-label={min ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={min}>
            {min ? <ChevronsRight aria-hidden="true" /> : <ChevronsLeft aria-hidden="true" />}
            <span className="lbl">Collapse</span>
          </button>
          <div className="foot-row">
            {bell}
            {isNew && <Link href="/welcome" className="nl"><Compass aria-hidden="true" /><span className="lbl">Finish setup</span></Link>}
            {!signedIn && <Link href="/login" className="cta"><LogIn aria-hidden="true" /><span className="lbl">Log in</span></Link>}
            {username && (
              <div className="menu-wrap" ref={menuRef}>
                <button type="button" className="me-btn" aria-expanded={menuOpen} onClick={() => setMenuAt(menuOpen ? null : pathname)} aria-label={`Account menu, ${username}`}>
                  <span className="avatar sm" style={{ background: color ?? "#ff4d2e" }}>{username[0].toUpperCase()}</span>
                  <span className="lbl">{username}</span>
                </button>
                {menuOpen && <div className="menu" onClick={(e) => { if ((e.target as HTMLElement).closest("a,button")) setMenuAt(null); }}>{account}</div>}
              </div>
            )}
          </div>
        </div>
      </nav>

      <div className="tabbar" ref={tabRef}>
        <span className="ind" aria-hidden="true" />
        {tabs.map((h) => link({ href: h, label: groups.flatMap((g) => g.links).find((l) => l.href === h)!.label }))}
        <button type="button" className="nl more" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={() => setSheetAt(sheetOpen ? null : pathname)}>
          <Ellipsis aria-hidden="true" strokeWidth={1.9} />
          <span className="lbl">More</span>
        </button>
      </div>

      {sheetOpen && (
        <>
          <div className="sheet-back" onClick={() => setSheetAt(null)} />
          <div className="sheet" role="dialog" aria-modal="true" aria-label="More" tabIndex={-1} ref={sheetRef}>
            <div className="sheet-grip" aria-hidden="true" />
            {groups.map((g) => (
              <div key={g.title} className="sheet-grp">
                <p className="grp-t">{g.title}</p>
                <div className="sheet-grid">
                  {g.links.map((l) => {
                    const Icon = ICONS[l.href];
                    return <Link key={l.href} href={l.href} className="sheet-link" aria-current={active === l.href ? "page" : undefined}><Icon aria-hidden="true" />{l.label}</Link>;
                  })}
                </div>
              </div>
            ))}
            {username ? <div className="sheet-acct">{account}</div> : <Link href="/login" className="btn">Log in</Link>}
          </div>
        </>
      )}
    </>
  );
}
