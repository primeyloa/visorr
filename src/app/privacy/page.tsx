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
      <h2>Delete your data</h2>
      <p>You can delete your account in Settings. That removes your data.</p>
    </div>
  );
}
