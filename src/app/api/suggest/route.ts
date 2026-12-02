import { NextResponse } from "next/server";
import { getMe } from "@/lib/profile/data";
import { loadSuggestions } from "@/lib/suggest/data";

export const dynamic = "force-dynamic";

// Never returns an error status: the screen just shows nothing when suggestions fail.
export async function GET() {
  try {
    const me = await getMe();
    return NextResponse.json(await loadSuggestions(me));
  } catch (e) {
    console.error("suggest route failed", e);
    return NextResponse.json({ picks: [], because: null, personal: false });
  }
}
