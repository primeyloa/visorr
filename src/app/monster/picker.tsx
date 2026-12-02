"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MonsterPicker({ mine = "", people = [] }: { mine?: string; people?: string[] }) {
  const router = useRouter();
  const [a, setA] = useState(mine);
  const [b, setB] = useState("");
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/monster/${encodeURIComponent(a.trim())}/${encodeURIComponent(b.trim())}`);
      }}
    >
      <h1>Taste Monster</h1>
      <p className="muted">Two usernames in, one monster out. Demo: <Link href="/monster/nova/kito">nova x kito</Link></p>
      <div className="row">
        <input placeholder="your username" value={a} onChange={(e) => setA(e.target.value)} required />
        <input placeholder="friend's username" value={b} onChange={(e) => setB(e.target.value)} required />
      </div>
      {people.length > 0 && (
        <div className="row" aria-label="Close taste">
          <span className="muted">Close taste:</span>
          {people.map((p) => (
            <button type="button" key={p} onClick={() => setB(p)} aria-pressed={b === p}>@{p}</button>
          ))}
        </div>
      )}
      <button type="submit">Make monster</button>
    </form>
  );
}
