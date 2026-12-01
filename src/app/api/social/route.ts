import { NextResponse, type NextRequest } from "next/server";
import { loadSocial } from "@/lib/social/data";
import { UUID } from "@/lib/social/constants";

// Batch read for story footers. Public numbers; "mine" only when signed in.
export async function GET(request: NextRequest) {
  const ids = [...new Set((request.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean))];
  if (!ids.length || ids.length > 100 || !ids.every((i) => UUID.test(i))) {
    return NextResponse.json({ error: "Bad ids" }, { status: 400 });
  }
  try {
    return NextResponse.json(await loadSocial(ids));
  } catch (e) {
    console.error("social load failed", e);
    return NextResponse.json({ error: "Could not load" }, { status: 500 });
  }
}
