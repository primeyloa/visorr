-- Séance: songs that went quiet. Run in the Supabase SQL editor after 0010. Safe to re-run.
-- Adds one read-only function. No tables, no writes, no changes to existing rows.
--   * seance_candidates returns public song data plus the username and colour of whoever
--     first posted it (the same data the public feed shows). No user ids, no emails, no notes.
--   * security definer with an empty search_path so it can count reactions (which RLS limits
--     to signed-in users) without exposing them. It returns only counts and dates.
--   * Revoked from everyone, then granted to anon and authenticated (public page).

create or replace function public.seance_candidates(p_limit int default 60)
returns table (
  song_id text, title text, artist text, art_url text, preview_url text,
  first_username text, first_color text,
  first_at timestamptz, last_at timestamptz,
  story_count bigint, reaction_count bigint
)
language sql stable security definer set search_path = '' as $$
  with per_song as (
    select st.song_id,
           min(st.created_at) as first_at,
           max(st.created_at) as last_story_at,
           count(*) as story_count
    from public.stories st
    group by st.song_id
  ),
  react as (
    select st.song_id, count(*) as reaction_count, max(r.created_at) as last_react_at
    from public.reactions r
    join public.stories st on st.id = r.story_id
    group by st.song_id
  )
  select s.id, s.title, s.artist, s.art_url, s.preview_url,
         fp.username, fp.color,
         ps.first_at,
         greatest(ps.last_story_at, coalesce(rc.last_react_at, ps.last_story_at)),
         ps.story_count,
         coalesce(rc.reaction_count, 0)
  from per_song ps
  join public.songs s on s.id = ps.song_id
  left join react rc on rc.song_id = ps.song_id
  left join lateral (
    select p.username, p.color
    from public.stories f
    join public.profiles p on p.id = f.user_id and p.username is not null
    where f.song_id = ps.song_id
    order by f.created_at asc
    limit 1
  ) fp on true
  order by 9 asc, s.id
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;

-- Grants: Supabase gives EXECUTE to anon and authenticated by default, so "from public" is not enough.
revoke all on function public.seance_candidates(int) from public, anon, authenticated;
grant execute on function public.seance_candidates(int) to anon, authenticated;

-- Checks (as anon with the publishable key):
--   rpc/seance_candidates returns rows with no user_id column.
--   select has_function_privilege('anon', 'public.seance_candidates(int)', 'execute');  -> true
--   No other new function exists in this file.
