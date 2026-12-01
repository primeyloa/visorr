"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MonsterPicker() {
  const router = useRouter();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  return (
    <form
      className="stack auth"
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
      <button type="submit">Make the monster</button>
    </form>
  );
}
