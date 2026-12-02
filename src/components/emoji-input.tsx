"use client";

import dynamic from "next/dynamic";
import { Smile } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { insertAtCaret } from "@/lib/emoji/insert";

const Panel = dynamic(() => import("./emoji-panel"), { ssr: false });

type Common = { value: string; onValue: (v: string) => void; maxLength?: number };
type Props = Common & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "maxLength"> & { multiline?: false };
type AreaProps = Common & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "maxLength"> & { multiline: true };

/** A text field with a smiley button. Emoji go in at the caret and still count toward maxLength. */
export default function EmojiInput(props: Props | AreaProps) {
  const { value, onValue, maxLength, multiline, ...rest } = props;
  const el = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  function close() { setOpen(false); btn.current?.focus(); }

  function pick(e: string) {
    const f = el.current;
    const r = insertAtCaret(value, f?.selectionStart ?? null, f?.selectionEnd ?? null, e, maxLength);
    if (!r) return;
    onValue(r.value);
    requestAnimationFrame(() => f?.setSelectionRange(r.caret, r.caret));
  }

  const common = { ...rest, value, maxLength, onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onValue(e.target.value) };
  return (
    <div className={`ef${multiline ? " ef-area" : ""}`} ref={wrap}>
      {multiline ? <textarea ref={el} {...(common as object)} /> : <input ref={el} {...(common as object)} />}
      <button type="button" ref={btn} className="ef-btn" aria-label="Add emoji" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Smile aria-hidden="true" strokeWidth={1.9} />
      </button>
      {open && <Panel onPick={pick} onClose={close} />}
    </div>
  );
}
