"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Song = { id: string; title: string; artist: string; art_url: string | null; preview_url: string | null };

/** Re-posts a song as the viewer's Story through the normal post route. Signed out goes to login. */
export default function RaiseButton({ song, signedIn }: { song: Song; signedIn: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [msg, setMsg] = useState("");

  async function raise() {
    if (!signedIn) return router.push("/login");
    setState("busy");
    setMsg("");
    try {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song, note: "Raised from the Séance" }),
      });
      if (!res.ok) {
        setMsg((await res.json().catch(() => ({}))).error ?? "It would not rise. Try again.");
        return setState("idle");
      }
      setState("done");
      router.refresh();
    } catch {
      setMsg("It would not rise. Try again.");
      setState("idle");
    }
  }

  return (
    <div>
      <button disabled={state !== "idle"} onClick={raise}>{state === "done" ? "Raised" : state === "busy" ? "Raising..." : "Raise it"}</button>
      {msg && <p className="error" role="alert">{msg}</p>}
    </div>
  );
}
