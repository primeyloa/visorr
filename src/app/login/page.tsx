"use client";

import { useState } from "react";
import AccessNotice from "@/components/access-notice";
import { createClient } from "@/lib/supabase/client";

export default function Login() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("Sending...");
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback` },
    });
    setMsg(error ? error.message : "Check your email for the link.");
  }

  return (
    <div className="stack auth">
    <form onSubmit={submit} className="stack">
      <h1>Log in</h1>
      <input type="email" aria-label="Email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button>Send magic link</button>
      <p className="muted">{msg}</p>
      <p className="muted">No password. By continuing you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy</a>.</p>
    </form>
    <AccessNotice />
    </div>
  );
}
