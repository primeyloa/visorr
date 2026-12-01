import { redirect } from "next/navigation";
import { getMe } from "@/lib/profile/data";
import WelcomeForm from "./form";

export const dynamic = "force-dynamic";

export default async function Welcome() {
  const me = await getMe();
  if (me.state === "out") redirect("/login");
  if (me.state === "ready") redirect(`/u/${me.username}`);
  // On a read error we show a message instead of redirecting, so there is no loop.
  if (me.state === "error") return <div className="error">Could not load your profile. Refresh to try again.</div>;
  return <WelcomeForm />;
}
