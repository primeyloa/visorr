import Link from "next/link";
import { getMe } from "@/lib/profile/data";
import LogoutButton from "./logout-button";
import NavBellSlot from "./nav-bell-slot";
import NavMoreSlot from "./nav-more-slot";

export default async function Nav() {
  const me = await getMe();
  const signedIn = me.state === "new" || me.state === "ready";
  return (
    <nav className="nav">
      <Link href="/" className="brand">Visorr</Link>
      <Link href="/feed">Feed</Link>
      <Link href="/search">{signedIn ? "Post" : "Search"}</Link>
      <Link href="/hum">Hum</Link>
      <Link href="/monster">Monster</Link>
      <Link href="/genre/lab">Genre Lab</Link>
      <NavMoreSlot />
      <NavBellSlot />
      {me.state === "ready" && (
        <Link href={`/u/${me.username}`} className="avatar-link" aria-label={`Your profile, ${me.username}`}>
          <span className="avatar sm" style={{ background: me.color }}>{me.username[0].toUpperCase()}</span>
        </Link>
      )}
      {me.state === "new" && <Link href="/welcome">Finish setup</Link>}
      {signedIn ? <LogoutButton /> : <Link href="/login">Log in</Link>}
    </nav>
  );
}
