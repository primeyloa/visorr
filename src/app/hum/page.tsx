"use client";

import { useEffect, useRef, useState } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { parseDay } from "@/lib/charts/trend";
import { createClient } from "@/lib/supabase/client";

type Candidate = { title: string; artist: string; score: number };
type Song = { id: string; title: string; artist: string; album: string; art_url: string; preview_url: string };

const MAX_SECONDS = 10;

function pickMime() {
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

export default function Hum() {
  return (
    <Suspense>
      <HumInner />
    </Suspense>
  );
}

function HumInner() {
  const router = useRouter();
  const promptDay = parseDay(useSearchParams().get("prompt"));
  const [left, setLeft] = useState(MAX_SECONDS);
  const [recording, setRecording] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [song, setSong] = useState<Song | null>(null);
  const [manual, setManual] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Song[]>([]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    rec.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function start() {
    setMsg(""); setCands(null); setSong(null); setBlob(null); setUrl(""); setManual(false);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) return setMsg("This browser cannot record. Search by hand.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const b = new Blob(chunks, { type: r.mimeType || "audio/webm" });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
      };
      rec.current = r;
      r.start();
      setRecording(true);
      setLeft(MAX_SECONDS);
      let n = MAX_SECONDS;
      timer.current = setInterval(() => {
        n -= 1;
        setLeft(n);
        if (n <= 0) stop();
      }, 1000);
    } catch {
      setMsg("No microphone access. Allow it, or search by hand.");
    }
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (rec.current?.state === "recording") rec.current.stop();
    setRecording(false);
  }

  async function find() {
    if (!blob) return;
    setBusy(true); setMsg("");
    try {
      const body = new FormData();
      body.set("audio", blob, "hum");
      const res = await fetch("/api/hum", { method: "POST", body });
      if (res.status === 401) return router.push("/login");
      const data = await res.json();
      if (!res.ok) setMsg(data.error ?? "Could not find the song.");
      else {
        setCands(data.candidates);
        if (!data.candidates.length) setManual(true);
      }
    } catch {
      setMsg("Could not find the song. Try again.");
    }
    setBusy(false);
  }

  async function lookup(query: string) {
    setBusy(true); setMsg("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) throw new Error();
      setResults(data.results ?? []);
      if (!data.results?.length) setMsg("Deezer has no match. Search by hand.");
    } catch {
      setMsg("Search failed. Please try again.");
    }
    setBusy(false);
  }

  async function pick(c: Candidate) {
    setBusy(true); setMsg("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(`${c.artist} ${c.title}`)}`);
      const data = await res.json();
      const first: Song | undefined = data.results?.[0];
      if (first) setSong(first);
      else { setMsg("Not on Deezer. Search by hand."); setManual(true); setQ(c.title); }
    } catch {
      setMsg("Search failed. Please try again.");
    }
    setBusy(false);
  }

  async function post() {
    if (!song) return;
    setBusy(true); setMsg("");
    try {
      let memo_path: string | undefined;
      if (blob) {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return router.push("/login");
        const ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
        memo_path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("memos").upload(memo_path, blob, { contentType: blob.type.split(";")[0] });
        if (error) { setMsg("Could not save your voice. Try again."); setBusy(false); return; }
      }
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song, note, memo_path, ...(promptDay ? { prompt_day: promptDay } : {}) }),
      });
      if (res.status === 401) return router.push("/login");
      if (!res.ok) { setMsg((await res.json()).error ?? "Post failed"); setBusy(false); return; }
      router.push(promptDay ? "/prompt" : "/feed");
    } catch {
      setMsg("Post failed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>Hum Graft</h1>
      {promptDay && <p className="muted">Answering today&apos;s prompt. Hum it, then post. <Link href="/prompt">See the prompt</Link></p>}
      <p className="muted">Hum or sing up to {MAX_SECONDS} seconds. We find the song. Your voice gets grafted onto the Story.</p>

      <div className="rec">
        <button className={`rec-btn${recording ? " live" : ""}`} onClick={recording ? stop : start} disabled={busy}>
          {recording ? "Stop" : blob ? "Redo" : "Record"}
        </button>
        <div className="rec-time" aria-live="polite">0:{String(left).padStart(2, "0")}</div>
        {url && <audio controls src={url} style={{ width: "100%" }} />}
        {blob && !recording && <button onClick={find} disabled={busy}>{busy && !cands ? "Listening..." : "Find the song"}</button>}
      </div>

      {msg && <p className="error">{msg}</p>}

      {cands && cands.length > 0 && !song && (
        <>
          <h2>Is it one of these?</h2>
          <ul className="cands">
            {cands.map((c) => (
              <li key={`${c.title}-${c.artist}`}>
                <span><strong>{c.title}</strong> <span className="muted">{c.artist}</span> <span className="pct">{Math.round(c.score)}%</span></span>
                <button onClick={() => pick(c)} disabled={busy}>Use</button>
              </li>
            ))}
          </ul>
        </>
      )}

      {!song && (cands || blob || manual) && (
        <p><button className="btn ghost" onClick={() => setManual(true)}>None of these? Search by hand</button></p>
      )}
      {manual && !song && (
        <>
          <form className="row" onSubmit={(e) => { e.preventDefault(); lookup(q); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Song or artist" required />
            <button disabled={busy}>Search</button>
          </form>
          <ul className="list" style={{ marginTop: ".75rem" }}>
            {results.map((s) => (
              <li key={s.id} className="item">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.art_url} alt="" width={56} height={56} />
                <div><div className="title">{s.title}</div><div className="sub">{s.artist}</div></div>
                <div className="extra"><button onClick={() => setSong(s)}>Use this song</button></div>
              </li>
            ))}
          </ul>
        </>
      )}

      {song && (
        <div className="item" style={{ marginTop: "1rem" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={song.art_url} alt="" width={56} height={56} />
          <div><div className="title">{song.title}</div><div className="sub">{song.artist}</div></div>
          <div className="extra">
            <audio controls preload="none" src={song.preview_url} />
            <input maxLength={280} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button onClick={post} disabled={busy}>{busy ? "Posting..." : blob ? "Post Story with my voice" : "Post Story"}</button>
            <button className="btn ghost" onClick={() => { setSong(null); setManual(true); }}>Change song</button>
          </div>
        </div>
      )}
    </div>
  );
}
