import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { identify } from "@/lib/hum/acrcloud";
import { viewerIsAdmin } from "@/lib/admin/server";

export const runtime = "nodejs";

const MAX_BYTES = 1024 * 1024; // 1 MB; 10s of opus is ~100 KB
// shortcut: in-memory per-instance limiter (resets on deploy / not shared across serverless instances); use a DB or KV counter if abused.
const hits = new Map<string, number[]>();
const LIMIT = 6;
const WINDOW_MS = 60_000;

function limited(userId: string) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) return true;
  recent.push(now);
  hits.set(userId, recent);
  return false;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!(await viewerIsAdmin(supabase, user.id)) && limited(user.id)) return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES + 4096) return NextResponse.json({ error: "Recording too big" }, { status: 413 });

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("audio");
  } catch {
    return NextResponse.json({ error: "Bad upload" }, { status: 400 });
  }
  if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "No audio" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Recording too big" }, { status: 413 });

  try {
    const { candidates, code } = await identify(new Uint8Array(await file.arrayBuffer()));
    // 1001 = no result. Anything else non-zero is an ACRCloud-side problem.
    if (code !== 0 && code !== 1001) {
      console.error("acrcloud status", code);
      return NextResponse.json({ error: "Song finder is unavailable" }, { status: 502 });
    }
    return NextResponse.json({ candidates });
  } catch (e) {
    console.error("hum identify failed", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ error: "Song finder is unavailable" }, { status: 502 });
  }
}
