import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // First login has no username yet: send it to /welcome. If the read fails, go home (no loop).
      const { data: { user } } = await supabase.auth.getUser();
      const { data: p } = user
        ? await supabase.from("profiles").select("username").eq("id", user.id).maybeSingle()
        : { data: null };
      if (p?.username) return NextResponse.redirect(`${origin}/u/${p.username}`);
      return NextResponse.redirect(`${origin}${p ? "/welcome" : "/"}`);
    }
  }
  return NextResponse.redirect(`${origin}/login`);
}
