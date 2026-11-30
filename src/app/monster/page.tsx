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
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/monster/${encodeURIComponent(a.trim())}/${encodeURIComponent(b.trim())}`);
      }}
    >
      <h1>Taste Monster</h1>
      <p>Two usernames in, one monster out. Demo: <Link href="/monster/nova/kito">nova x kito</Link></p>
      <input placeholder="your username" value={a} onChange={(e) => setA(e.target.value)} required />{" "}
      <input placeholder="friend's username" value={b} onChange={(e) => setB(e.target.value)} required />{" "}
      <button type="submit">Make monster</button>
    </form>
  );
}
