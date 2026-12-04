# Visorr

Social music sharing. Friends post the songs they love, compare taste, and turn two people's taste into one shareable monster.

Live: https://visorr-ten.vercel.app
Try first (no login): https://visorr-ten.vercel.app/monster/nova/kito

Built for Kiroween 2026, category Frankenstein: two people's music taste, stitched into one monster.

## Features

| Feature | What it does |
|---|---|
| Stories and feed | Post a song with an optional note (280 characters). The feed shows the latest Stories. |
| Taste Monster | Pick two usernames. Get a 0-100 score, a monster name, a stitched mix with 30-second previews, and a share image. |
| Genre Lab | Pick two genres, get one hybrid list. |
| Hum Graft | Hum or record a clip and match it to a song with ACRCloud. |
| Spotify | Connect, search songs, albums and playlists, play in the app or open in Spotify. |
| Share my taste | Opt in to publish your Spotify taste on your profile. |
| Charts, rooms, comments, reactions | Community lists, talk about a song, react to posts. |
| Smart picks and daily prompt | Song suggestions and a daily question to answer with a song or a hum. |

## Stack

- Next.js 16 (App Router), TypeScript, React 19
- Supabase: Postgres with row-level security, magic-link login
- Deezer and MusicBrainz (songs), Odesli (links), Last.fm (similar songs), ACRCloud (humming), Spotify PKCE (connect and play)
- `next/og` for share images. Vercel for hosting.

## Run it

1. `npm install`
2. `cp .env.example .env.local` and fill in the values below.
3. In the Supabase SQL editor, run every file in `supabase/migrations/` in number order. Then run `supabase/seed_taste_monster.sql` and `supabase/seed_genre_lab.sql` for the demo users nova, kito and mira.
4. In Supabase, go to Auth > URL Configuration and add `http://localhost:3000/auth/callback` to Redirect URLs.
5. `npm run dev` and open http://localhost:3000

### Environment

| Variable | Needed for | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | everything | your project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | everything | `sb_publishable_...`. Never use a `sb_secret_...` key here. |
| `NEXT_PUBLIC_SITE_URL` | share images | set to the deployed URL, or image links point to localhost |
| `SPOTIFY_CLIENT_ID` | Spotify | server-only. PKCE needs no client secret. |
| `ACRCLOUD_HOST`, `ACRCLOUD_ACCESS_KEY`, `ACRCLOUD_ACCESS_SECRET` | Hum Graft | server-only |

The Taste Monster pages, search and feed work without Spotify and ACRCloud keys.

## Checks

Run one at a time:

```
npx tsc --noEmit
npm run lint
npm run build
node --test $(find src -name "*.test.mjs")
```

## How the score works

Weighted Jaccard overlap: songs 50%, artists 30%, genres 20%. A dimension with no data on either side is dropped and the others are rescaled. Identical lists score 100 and disjoint lists score 0. See `src/lib/taste-monster/score.ts` and its tests.

## Security notes

- Row-level security on every table. Users write only their own rows.
- Public share pages use narrow `security definer` functions that return only song fields.
- Security headers are set in `next.config.ts`.
- Image URLs from users are limited to Spotify hosts.
- Known trade-off: a user's song list is readable by username (Stories already show the same songs).

## Built with Kiro

Planned, built and tested with Kiro and Kiro Crew. See [docs/KIRO.md](docs/KIRO.md) and the `.kiro/` folder (steering, spec, hook).

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the app fits together
- [docs/KIRO.md](docs/KIRO.md): how Kiro was used
- [HANDOFF.md](HANDOFF.md): notes from the first build step

## License

MIT. See [LICENSE](LICENSE).
