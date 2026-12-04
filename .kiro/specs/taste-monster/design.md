# Taste Monster: design

## Flow

```
/monster/<a>/<b>
  -> rpc taste_monster_songs(username)  (x2, security definer, public)
  -> tasteScore(a, b)        src/lib/taste-monster/score.ts
  -> stitchMix(a, b, 10)     src/lib/taste-monster/mix.ts
  -> monsterName(a, b, score)
  -> fresh Deezer previews (cached 30 minutes)
  -> page + opengraph-image (next/og, 1200x630)
```

## Score

Weighted Jaccard overlap, rounded to an integer:

| Dimension | Weight |
|---|---|
| Songs | 0.5 |
| Artists | 0.3 |
| Genres | 0.2 |

A dimension with an empty union is skipped, and the remaining weights are divided by their sum. Text is trimmed and lower-cased before comparing.

## Data access

Tables are readable only by signed-in users (row-level security). A public share link must work for anyone, including social crawlers. A `security definer` function `taste_monster_songs(username)` returns only song fields for one user (up to 100). This is the one deliberate public door.

Risk: a user's song list is readable by username. Stories already expose the same songs.

## Files

- `src/lib/taste-monster/score.ts`, `mix.ts`, `matches.ts`, `data.ts`
- `src/lib/taste-monster/score.test.mjs`, `matches.test.mjs` (plain node tests)
- `src/app/monster/` (picker and card pages)
- `supabase/migrations/0002_taste_monster.sql`
