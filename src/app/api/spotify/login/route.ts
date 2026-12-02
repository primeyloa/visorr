import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { config } from "@/lib/spotify/api";
import { challengeFor, COOKIE, packCookie, randomToken, SCOPE, siteBase } from "@/lib/spotify/pure";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const c = config();
  const base = siteBase(process.env.NEXT_PUBLIC_SITE_URL);
  if (!c) return NextResponse.redirect(`${base}/settings/profile?spotify=unset`);

  const state = randomToken(16);
  const verifier = randomToken(48);
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: c.clientId,
    scope: SCOPE,
    redirect_uri: c.redirect,
    state,
    code_challenge_method: "S256",
    code_challenge: await challengeFor(verifier),
  }).toString();

  const res = NextResponse.redirect(url);
  res.cookies.set(COOKIE, packCookie(state, verifier), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // Safari rejects Secure cookies on http://127.0.0.1 in dev
    sameSite: "lax",
    path: "/api/spotify",
    maxAge: 600,
  });
  return res;
}
