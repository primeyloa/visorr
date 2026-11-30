# Visorr

Social music sharing. Foundation: magic-link login, Deezer song search, post Stories, feed.

## Run
1. `npm install`
2. `cp .env.example .env.local` and set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`). Never put a `sb_secret_...` key in this app.
3. Apply `supabase/migrations/0001_init.sql` (Supabase SQL editor, or `supabase db push`).
4. In Supabase Auth > URL Configuration, add `http://localhost:3000/auth/callback` to Redirect URLs.
5. `npm run dev`, open http://localhost:3000

Checks: `npm run lint`, `npm run build` (run one at a time).
