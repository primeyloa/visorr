"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Disc3, Hash, Users, type LucideIcon } from "lucide-react";
import { SEARCH_AT, filterGroups, groupRooms, typeahead, type RoomRow } from "@/lib/rooms/picker";

const ICON: Record<string, LucideIcon> = { feed: Disc3, genre: Hash, room: Users };

/** Optional "Post into a room". Renders nothing when signed out or in no rooms, so the post flow looks as before. */
export default function RoomPicker({ value, onChange }: { value: string; onChange: (slug: string) => void }) {
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const uid = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ s: "", t: 0 });

  useEffect(() => {
    let live = true;
    fetch("/api/rooms")
      .then((r) => (r.ok ? r.json() : { rooms: [] }))
      .then((d) => { if (live) setRooms(d.rooms ?? []); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const all = useMemo(() => groupRooms(rooms), [rooms]);
  const searchable = rooms.length + 1 > SEARCH_AT;
  const groups = useMemo(() => filterGroups(all, q), [all, q]);
  const flat = useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const current = all.flatMap((g) => g.options).find((o) => o.value === value) ?? all[0]?.options[0];

  // Close on outside press.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  // Keep the active option scrolled into view.
  useEffect(() => {
    if (open) document.getElementById(`${uid}-o${at}`)?.scrollIntoView({ block: "nearest" });
  }, [open, at, uid]);

  if (!rooms.length) return null;

  function show() {
    setQ("");
    setAt(Math.max(0, all.flatMap((g) => g.options).findIndex((o) => o.value === value)));
    setOpen(true);
    requestAnimationFrame(() => (box.current?.querySelector<HTMLElement>("input.rp-q") ?? list.current)?.focus());
  }
  function close(refocus = true) {
    setOpen(false);
    if (refocus) btn.current?.focus();
  }
  function pick(i: number) {
    const o = flat[i];
    if (!o) return;
    onChange(o.value);
    close();
  }
  function key(e: React.KeyboardEvent) {
    const n = flat.length;
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(n - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setAt(0); }
    else if (e.key === "End") { e.preventDefault(); setAt(n - 1); }
    else if (e.key === "Enter") { e.preventDefault(); pick(at); }
    else if (e.key === " " && !searchable) { e.preventDefault(); pick(at); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "Tab") close(false);
    else if (!searchable && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = e.timeStamp;
      typed.current = { s: now - typed.current.t > 700 ? e.key : typed.current.s + e.key, t: now };
      const j = typeahead(flat.map((o) => o.label), typed.current.s, at - (typed.current.s.length > 1 ? 1 : 0));
      if (j >= 0) setAt(j);
    }
  }
  function onButton(e: React.KeyboardEvent) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); }
  }

  const starts = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.options.length, 0));
  return (
    <div className="stack rp" ref={box}>
      <span className="muted" id={`${uid}-l`}>Post into a room (optional)</span>
      <button
        ref={btn}
        type="button"
        className="rp-btn"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-lb`}
        aria-labelledby={`${uid}-l ${uid}-v`}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onButton}
      >
        <span className="rp-ico">{current && (() => { const I = ICON[current.icon]; return <I aria-hidden="true" size={18} />; })()}</span>
        <span className="rp-val" id={`${uid}-v`}>{current?.label ?? "Just the feed"}</span>
        <ChevronDown aria-hidden="true" size={18} className="rp-chev" />
      </button>
      <input type="hidden" name="room_slug" value={value} />
      {open && (
        <>
          <div className="rp-back" aria-hidden="true" onClick={() => close(false)} />
          <div className="rp-pop" onKeyDown={key}>
            <span className="rp-grab" aria-hidden="true" />
            {searchable && (
              <input
                className="rp-q"
                type="search"
                value={q}
                onChange={(e) => { setQ(e.target.value); setAt(0); }}
                placeholder="Find a room"
                aria-label="Find a room"
                aria-controls={`${uid}-lb`}
                aria-activedescendant={flat.length ? `${uid}-o${at}` : undefined}
              />
            )}
            <div ref={list} id={`${uid}-lb`} role="listbox" tabIndex={-1} aria-labelledby={`${uid}-l`} aria-activedescendant={flat.length ? `${uid}-o${at}` : undefined} className="rp-list">
              {groups.map((g, gi) => (
                <div key={g.title} role="group" aria-label={g.title}>
                  <div className="rp-gh" aria-hidden="true">{g.title}</div>
                  {g.options.map((o, oi) => {
                    const i = starts[gi] + oi;
                    const I = ICON[o.icon];
                    const sel = o.value === value;
                    return (
                      <div key={o.value || "feed"} id={`${uid}-o${i}`} role="option" aria-selected={sel} className={`rp-opt${i === at ? " act" : ""}`} onPointerMove={() => setAt(i)} onClick={() => pick(i)}>
                        <span className="rp-ico"><I aria-hidden="true" size={18} /></span>
                        <span className="rp-txt"><strong>{o.label}</strong><small>{o.hint}</small></span>
                        {sel && <Check aria-hidden="true" size={18} className="rp-check" />}
                      </div>
                    );
                  })}
                </div>
              ))}
              {!flat.length && <p className="muted rp-none">No rooms match.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
