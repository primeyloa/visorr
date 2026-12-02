import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Your own data as a JSON download. The database function reads auth.uid(), so it can only return the caller's rows.
export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data, error } = await db.rpc("export_my_data");
  if (error) {
    console.error("export_my_data failed", error.code);
    return NextResponse.json({ error: "Could not export. Try again." }, { status: 500 });
  }
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="visorr-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
