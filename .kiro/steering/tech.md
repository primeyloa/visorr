---
inclusion: always
---

# Tech rules

## Stack
Next.js 16 (App Router) and TypeScript. Supabase (Postgres, RLS, magic-link auth). Deezer and MusicBrainz for songs, Odesli for links, Last.fm for similar songs, ACRCloud for humming, Spotify (PKCE) for connect and play. Deployed on Vercel.

## Secrets
- Use the Supabase publishable key (`sb_publishable_...`) in the app. Never use a `sb_secret_...` key.
- Spotify, ACRCloud and similar keys are server-only. Never prefix them with `NEXT_PUBLIC_`.
- `.env.example` holds placeholders only. Real values go in `.env.local` or Vercel settings, never in code, commits or chat.
- Never commit `.env*` (except `.env.example`) or `*.swp` files. Check before every commit.

## Data and security
- Every table has row-level security. Users write only their own rows.
- Public share pages read data through narrow `security definer` functions that return only the fields needed (for example `taste_monster_songs`).
- Image URLs from users must be limited to Spotify hosts.
- Keep the security headers from the headers config. Do not weaken them.
- Use `.eq()` on a lower-cased value for usernames, never `ilike` (an underscore acts as a wildcard).
- Deezer preview URLs expire. Fetch fresh links when a card loads.

## Checks
Run one at a time (the dev machine has little memory): `npx tsc --noEmit`, `npm run lint`, `npm run build`, then the unit tests.
