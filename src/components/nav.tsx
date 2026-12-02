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
      <Link href="/" className="brand" aria-label="Visorr home">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M3 10a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v3c0 6-4.5 11-10 11h-1.5a5 5 0 0 1-4.2-2.3l-1.6-2.5A4 4 0 0 0 8.3 17H6a3 3 0 0 1-3-3z" fill="#ff4d2e" />
        </svg>
        Visorr
      </Link>
      <div className="nav-links">
        <Link href="/feed">Feed</Link>
        <Link href="/search">{signedIn ? "Post" : "Search"}</Link>
        <Link href="/hum">Hum</Link>
        <Link href="/monster">Monster</Link>
        <Link href="/genre/lab">Genre Lab</Link>
        <Link href="/seance">Séance</Link>
        <NavMoreSlot />
      </div>
      <NavBellSlot />
      {me.state === "ready" && (
        <Link href={`/u/${me.username}`} className="avatar-link" aria-label={`Your profile, ${me.username}`}>
          <span className="avatar sm" style={{ background: me.color }}>{me.username[0].toUpperCase()}</span>
        </Link>
      )}
      {me.state === "ready" && <Link href="/settings">Settings</Link>}
      {me.state === "new" && <Link href="/welcome">Finish setup</Link>}
      {signedIn ? <LogoutButton /> : <Link href="/login" className="cta">Log in</Link>}
    </nav>
  );
}
