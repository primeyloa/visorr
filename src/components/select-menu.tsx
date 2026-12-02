"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { SEARCH_AT, filterGroups, groupOptions, moveIndex, placeBelow, typeahead, type Opt } from "@/lib/select-menu";

export type { Opt };

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: Opt[];
  /** Visible label above the button. */
  label: string;
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  placeholder?: string;
  /** Posts `value` under this name in a plain form. */
  name?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  /** Maps Opt.icon to an icon. */
  icons?: Record<string, LucideIcon>;
  /** Show the filter box from this many options up. */
  searchAt?: number;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
};

type Place = { left: number; width: number; top?: number; bottom?: number; maxH: number };

/** Accessible select: combobox button, listbox popover, groups, icons, type-ahead, bottom sheet on phones. */
export default function SelectMenu({
  value, onChange, options, label, hideLabel, placeholder = "Choose", name, disabled, size = "md", icons,
  searchAt = SEARCH_AT, searchPlaceholder = "Find an option", emptyText = "Nothing matches.", className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [place, setPlace] = useState<Place | null>(null);
  const uid = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ s: "", t: 0 });

  const all = useMemo(() => groupOptions(options), [options]);
  const searchable = options.length > searchAt;
  const groups = useMemo(() => filterGroups(all, q), [all, q]);
  const flat = useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const current = options.find((o) => o.value === value);
  const Icon = (k?: string) => { const I = k ? icons?.[k] : undefined; return I ? <span className="rp-ico"><I aria-hidden="true" size={18} /></span> : null; };

  const measure = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const down = placeBelow(below, above, 280);
    const width = Math.min(Math.max(r.width, 224), 448, vw - 16);
    const left = Math.max(8, Math.min(r.left, vw - width - 8));
    const maxH = Math.max(160, Math.min(352, (down ? below : above) - 6));
    setPlace(down ? { left, width, top: r.bottom + 6, maxH } : { left, width, bottom: vh - r.top + 6, maxH });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [open, measure]);

  // Lock page scroll while the phone sheet is open. Released on close and unmount.
  useEffect(() => {
    if (!open || !window.matchMedia("(max-width: 719px)").matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Close on outside press.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  // Keep the active option in view.
  useEffect(() => {
    if (open) document.getElementById(`${uid}-o${at}`)?.scrollIntoView({ block: "nearest" });
  }, [open, at, uid]);

  function show() {
    if (disabled) return;
    setQ("");
    setAt(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
    requestAnimationFrame(() => (pop.current?.querySelector<HTMLElement>("input.rp-q") ?? list.current)?.focus());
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
    if (["ArrowDown", "ArrowUp", "Home", "End", "PageDown", "PageUp"].includes(e.key)) {
      if (e.key === "Home" || e.key === "End") { if (searchable && (e.target as HTMLElement).tagName === "INPUT") return; }
      e.preventDefault();
      setAt((a) => moveIndex(a, e.key, flat.length));
    }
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
  const act = flat.length ? `${uid}-o${at}` : undefined;
  const style = place
    ? ({ "--pl": `${place.left}px`, "--pw": `${place.width}px`, "--pt": place.top !== undefined ? `${place.top}px` : "auto", "--pb": place.bottom !== undefined ? `${place.bottom}px` : "auto", "--pmh": `${place.maxH}px` } as React.CSSProperties)
    : undefined;

  return (
    <div className={`stack rp rp-${size}${className ? ` ${className}` : ""}`}>
      <span className={hideLabel ? "sm-vh" : "muted"} id={`${uid}-l`}>{label}</span>
      <button
        ref={btn}
        type="button"
        className="rp-btn"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-lb`}
        aria-labelledby={`${uid}-l ${uid}-v`}
        disabled={disabled}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onButton}
      >
        {Icon(current?.icon)}
        <span className={`rp-val${current ? "" : " rp-ph"}`} id={`${uid}-v`}>{current?.label ?? placeholder}</span>
        <ChevronDown aria-hidden="true" size={18} className="rp-chev" />
      </button>
      {name && <input type="hidden" name={name} value={value} />}
      {open && place && createPortal(
        <>
          <div className="rp-back" aria-hidden="true" onClick={() => close(false)} />
          <div className="rp-pop" ref={pop} style={style} onKeyDown={key}>
            <span className="rp-grab" aria-hidden="true" />
            {searchable && (
              <input
                className="rp-q"
                type="search"
                value={q}
                onChange={(e) => { setQ(e.target.value); setAt(0); }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={`${uid}-lb`}
                aria-activedescendant={act}
              />
            )}
            <div ref={list} id={`${uid}-lb`} role="listbox" tabIndex={-1} aria-labelledby={`${uid}-l`} aria-activedescendant={act} className="rp-list">
              {groups.map((g, gi) => (
                <div key={g.title || "_"} role="group" aria-label={g.title || label}>
                  {g.title && <div className="rp-gh" aria-hidden="true">{g.title}</div>}
                  {g.options.map((o, oi) => {
                    const i = starts[gi] + oi;
                    const sel = o.value === value;
                    return (
                      <div key={o.value || "_"} id={`${uid}-o${i}`} role="option" aria-selected={sel} className={`rp-opt${i === at ? " act" : ""}`} onPointerMove={() => setAt(i)} onClick={() => pick(i)}>
                        {Icon(o.icon)}
                        <span className="rp-txt"><strong>{o.label}</strong>{o.hint && <small>{o.hint}</small>}</span>
                        {sel && <Check aria-hidden="true" size={18} className="rp-check" />}
                      </div>
                    );
                  })}
                </div>
              ))}
              {!flat.length && <p className="muted rp-none">{emptyText}</p>}
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}
