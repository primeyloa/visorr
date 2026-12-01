-- S1 Identity: profile fields, username rules, public profile reads, streak.
-- Run in the Supabase SQL editor after 0004. Safe to re-run.
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists color text not null default '#a78bfa';
alter table public.profiles add column if not exists fav_genres text[] not null default '{}';

-- not valid: rows that already exist are not re-checked; every new or changed row is.
do $$ begin
  alter table public.profiles add constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_]{3,20}$') not valid;
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_bio_len check (bio is null or char_length(bio) <= 160);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_color_format check (color ~ '^#[0-9a-fA-F]{6}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_fav_genres_len check (cardinality(fav_genres) <= 5);
exception when duplicate_object then null; end $$;

-- Live "is this name free?" check for the welcome page.
create or replace function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_username ~ '^[a-z0-9_]{3,20}$'
    and not exists (select 1 from public.profiles where lower(username) = lower(p_username));
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Public profile header. No email, no id.
create or replace function public.profile_public(p_username text)
returns table (username text, color text, bio text, fav_genres text[], created_at timestamptz, story_count bigint)
language sql stable security definer set search_path = '' as $$
  select p.username, p.color, p.bio, p.fav_genres, p.created_at,
         (select count(*) from public.stories st where st.user_id = p.id)
  from public.profiles p
  where lower(p.username) = lower(p_username);
$$;
revoke all on function public.profile_public(text) from public;
grant execute on function public.profile_public(text) to anon, authenticated;

-- A user's Stories, newest first. Memo files stay private, so memo_path is not returned.
create or replace function public.user_stories_public(p_username text, p_limit int default 60)
returns table (id uuid, note text, created_at timestamptz, song_id text, title text, artist text,
               art_url text, preview_url text, genre text)
language sql stable security definer set search_path = '' as $$
  select st.id, st.note, st.created_at, s.id, s.title, s.artist, s.art_url, s.preview_url, s.genre
  from public.profiles p
  join public.stories st on st.user_id = p.id
  join public.songs s on s.id = st.song_id
  where lower(p.username) = lower(p_username)
  order by st.created_at desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;
revoke all on function public.user_stories_public(text, int) from public;
grant execute on function public.user_stories_public(text, int) to anon, authenticated;

-- Current streak: days in a row (UTC) with at least one Story, counted if the run
-- ends today or yesterday. Otherwise 0. Gaps-and-islands, no job.
create or replace function public.user_streak(p_username text)
returns int language sql stable security definer set search_path = '' as $$
  with d as (
    select distinct (st.created_at at time zone 'utc')::date as day
    from public.profiles p join public.stories st on st.user_id = p.id
    where lower(p.username) = lower(p_username)
  ), g as (
    select day, day - (row_number() over (order by day))::int as grp from d
  ), islands as (
    select max(day) as last_day, count(*)::int as len from g group by grp
  )
  select coalesce((select len from islands
                   where last_day >= (now() at time zone 'utc')::date - 1
                   order by last_day desc limit 1), 0);
$$;
revoke all on function public.user_streak(text) from public;
grant execute on function public.user_streak(text) to anon, authenticated;

-- Check by hand (replace the name): select public.user_streak('nova');
