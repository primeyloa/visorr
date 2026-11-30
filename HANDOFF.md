# Handoff: brief 001 foundation

## Changed
- Next.js 16 (App Router, TS, ESLint flat config). `src/proxy.ts` refreshes the Supabase session (Next 16 name for middleware).
- `supabase/migrations/0001_init.sql`: `profiles`, `songs`, `stories` (user_id, song_id, note, created_at). RLS on; any signed-in user reads, users write only their own rows. Trigger creates a profile on signup.
- `/login` magic link (`signInWithOtp`) + `/auth/callback` code exchange.
- `/api/search` proxies Deezer (art + 30s preview). `/search` page.
- `/api/stories` POST upserts the song, inserts the Story. `/feed` lists latest 50.
- Uses `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Placeholders only in `.env.example`.

## Verified
- `npm run lint` pass. `npm run build` pass.
- Live: `/api/search` returned Deezer results with art and preview URLs.
- NOT verified live: sign-in, post, feed. They need the owner's key in `.env.local`, the migration applied, and the redirect URL added.

## Skipped
GitHub login, MusicBrainz fallback, Odesli links, design polish, profile editing, unit tests.

## Risks
- `songs` insert policy allows any signed-in user (needed for upsert). Songs are public Deezer data, but a user could write junk rows. Move to a server-side function later.
- Deezer preview URLs are signed and expire; old Stories may lose audio.
- Search route has no rate limit.
- First commit (README) on `main` exists locally only; see PR note.
