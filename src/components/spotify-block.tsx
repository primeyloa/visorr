import Link from "next/link";
import TasteCard from "@/components/taste-card";
import { spotifySnapshot } from "@/lib/spotify/api";

// Owner-only: shown on your own profile. Renders nothing when not linked or Spotify fails.
export default async function SpotifyBlock({ userId }: { userId: string }) {
  const snap = await spotifySnapshot(userId);
  if (!snap) return null;
  return (
    <TasteCard snap={snap} title="Your Spotify" note="Only you see this. It is private unless you share it.">
      <p className="taste-own"><Link href="/settings#s-share">Share my taste</Link></p>
    </TasteCard>
  );
}
