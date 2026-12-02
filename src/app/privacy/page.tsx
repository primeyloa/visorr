export const metadata = { title: "Privacy | Visorr" };

export default function Privacy() {
  return (
    <div className="stack">
      <h1>Privacy</h1>
      <p>Visorr is a small app for sharing songs. This page says what we keep.</p>
      <h2>What we store</h2>
      <p>Your email (for the sign-in link), your username, the songs you share, and your reactions and comments.</p>
      <p>If you link Spotify, we store your top artists and tracks to suggest songs. You can unlink in Settings.</p>
      <h2>Humming</h2>
      <p>If you hum a tune, the audio is sent to a song-matching service to find the song. We do not keep the recording.</p>
      <h2>Passwords</h2>
      <p>There are no passwords. We never ask for your Spotify or email password.</p>
      <h2>Third parties</h2>
      <p>Song data comes from Deezer, Spotify, MusicBrainz and Odesli. Accounts are stored with Supabase. The site runs on Vercel.</p>
      <h2>Your searches</h2>
      <p>If the &ldquo;Use my searches for picks&rdquo; switch in Settings is on, the songs you search for are used to suggest songs to you, and only for that. You can clear them in Settings.</p>
      <h2>Spotify taste sharing</h2>
      <p>Sharing your Spotify taste on your public profile is optional and off by default. If you turn it on, you can turn it off and remove it in Settings.</p>
      <h2>Download or delete your data</h2>
      <p>In Settings you can download your data and delete your account. Deleting removes your data.</p>
      <h2>Selling</h2>
      <p>We do not sell your data.</p>
      <h2>Contact</h2>
      <p>contact: add your email here (placeholder, not a real address yet)</p>
    </div>
  );
}
