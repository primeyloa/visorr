import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { config, exchangeCode, forget, whoAmI } from "@/lib/spotify/api";
import { checkState, COOKIE, siteBase } from "@/lib/spotify/pure";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const base = siteBase(process.env.NEXT_PUBLIC_SITE_URL);
  const back = (code: string) => {
    const res = NextResponse.redirect(`${base}/settings/profile?spotify=${code}`);
    res.cookies.set(COOKIE, "", { path: "/api/spotify", maxAge: 0 });
    return res;
  };

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(`${base}/login`);
  if (!config()) return back("unset");

  const q = req.nextUrl.searchParams;
  if (q.get("error")) return back("denied");
  const verifier = checkState(req.cookies.get(COOKIE)?.value, q.get("state"));
  const code = q.get("code");
  if (!verifier || !code) return back("error");

  const t = await exchangeCode(code, verifier);
  if (!t?.access_token || !t.refresh_token) return back("error");
  const me = await whoAmI(t.access_token);
  if (me === "notallowed") return back("notallowed");
  if (me === "error") return back("error");

  const { error } = await db.rpc("spotify_link_save", { p_refresh: t.refresh_token, p_spotify_id: me.id, p_name: me.name });
  if (error) {
    console.error("spotify save failed", error.code);
    return back("error");
  }
  forget(user.id);
  return back("ok");
}
