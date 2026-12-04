# Architecture

```
Browser
  |
Next.js App Router (Vercel)
  |-- src/app/*          pages (feed, monster, genre, hum, spotify, rooms, charts, u/<name> ...)
  |-- src/app/api/*      route handlers (search, stories, hum, spotify, comments, reactions ...)
  |-- src/proxy.ts       refreshes the Supabase session on each request
  |-- src/lib/*          pure logic and data helpers
  |
Supabase (Postgres + RLS + Auth)     external APIs
  supabase/migrations/0001..0017       Deezer, MusicBrainz, Odesli,
                                       Last.fm, ACRCloud, Spotify
```

## Folders

| Path | Job |
|---|---|
| `src/app` | Pages and API routes |
| `src/components` | Shared UI parts |
| `src/lib/taste-monster` | Score, mix, name, matches (pure, unit tested) |
| `src/lib/genre-lab`, `hum`, `spotify`, `suggest` | Feature logic |
| `src/lib/supabase` | Browser and server clients |
| `supabase/migrations` | Database schema, in order |
| `supabase/seed_*.sql` | Demo users and genres |
| `scripts` | One-off helper scripts |
| `.kiro` | Kiro steering, spec and hook |

## Data and access

- Every table has row-level security. Signed-in users read; users write only their own rows.
- Public pages (monster cards, profile taste) read through `security definer` functions that return a small set of fields for one username.
- Server-only keys (Spotify client id, ACRCloud) are read in route handlers and never sent to the browser.

## Request examples

- Search: browser -> `/api/search` -> Deezer -> album art and a 30-second preview.
- Post: browser -> `/api/stories` -> upsert song, insert Story under the signed-in user.
- Hum: browser records a clip -> `/api/hum` -> ACRCloud -> best match.
- Share card: crawler -> `/monster/<a>/<b>/opengraph-image` -> 1200x630 PNG.

## Known limits

- Deezer previews expire, so they are fetched when a card loads.
- Real humming is still being tested. Matching a recorded song works.
- Spotify connect may be limited to accounts added in the Spotify dashboard (development mode).
