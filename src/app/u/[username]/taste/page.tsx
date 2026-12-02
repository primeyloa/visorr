import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ShareTasteButton from "@/components/share-button";
import TasteCard from "@/components/taste-card";
import { getMe, loadProfile, USERNAME_RE } from "@/lib/profile/data";
import { asOf, isStale } from "@/lib/spotify/share";
import { loadShared } from "@/lib/spotify/shared";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const title = `@${username.toLowerCase()}'s Spotify taste - Visorr`;
  return { title, openGraph: { title }, twitter: { card: "summary_large_image", title } };
}

export default async function TastePage({ params }: Props) {
  const username = (await params).username.toLowerCase();
  if (!USERNAME_RE.test(username)) notFound();
  const profile = await loadProfile(username);
  if (!profile) notFound();
  const [shared, me] = await Promise.all([loadShared(username), getMe()]);
  const mine = me.state === "ready" && me.username.toLowerCase() === username;

  if (!shared) {
    return (
      <div className="empty big-state">
        <p className="state-code">Spotify taste</p>
        <h1>@{profile.username}</h1>
        <p>{mine ? "You are not sharing your Spotify taste." : "This person has not shared their Spotify taste."}</p>
        <div className="row">
          {mine && <Link href="/settings#s-share" className="btn">Share my taste</Link>}
          <Link href={`/u/${profile.username}`} className={mine ? "btn ghost" : "btn"}>Back to profile</Link>
        </div>
      </div>
    );
  }
  const stale = isStale(shared.updatedAt);
  return (
    <div className="stack">
      <h1>@{profile.username}&apos;s Spotify taste</h1>
      <TasteCard snap={shared.snap} title="Spotify taste" asOf={asOf(shared.updatedAt)} stale={stale}
        note={mine ? "You chose to share this. You can remove it in Settings." : `@${profile.username} chose to share this.`}>
        <div className="taste-actions">
          <ShareTasteButton title={`@${profile.username}'s Spotify taste on Visorr`} />
          {me.state === "ready" && !mine && <Link href={`/monster/${me.username}/${profile.username}`} className="btn ghost">Compare taste</Link>}
          <Link href={`/u/${profile.username}`} className="btn ghost">Profile</Link>
          {mine && <Link href="/settings#s-share" className="btn ghost">Manage</Link>}
        </div>
      </TasteCard>
    </div>
  );
}
