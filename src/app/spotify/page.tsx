import type { Metadata } from "next";
import Link from "next/link";
import { getMe } from "@/lib/profile/data";
import { linkState } from "@/lib/spotify/api";
import SpotifySearch from "./search";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spotify - Visorr" };

export default async function SpotifyPage() {
  const me = await getMe();
  const sp = me.state === "ready" ? await linkState() : null;
  return (
    <div className="sp-page">
      <header className="page-head"><h1>Spotify</h1><p className="muted">Search songs, albums and playlists. Play them here or in Spotify.</p></header>
      {me.state === "out" ? (
        <div className="empty"><p>Log in to search Spotify.</p><Link href="/login" className="btn">Log in</Link></div>
      ) : me.state !== "ready" ? (
        <div className="empty"><p>Finish your profile first.</p><Link href="/welcome" className="btn">Continue</Link></div>
      ) : !sp?.linked ? (
        <div className="empty">
          <p>{sp?.setup ? "Link your Spotify account to search it here." : "Spotify is not set up on this site yet."}</p>
          <Link href="/settings/spotify" className="btn">{sp?.setup ? "Link Spotify" : "About Spotify"}</Link>
        </div>
      ) : (
        <SpotifySearch />
      )}
    </div>
  );
}
