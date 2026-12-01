-- S4 Community: weekly charts + daily prompt (no rooms).
-- Run in the Supabase SQL editor after 0007b. Safe to re-run. Does not touch existing rows.

-- ---------- daily prompt ----------
create table if not exists public.prompts (
  day date primary key,
  text text not null check (char_length(text) between 3 and 140)
);
alter table public.prompts enable row level security;
-- Nobody reads the table directly: pages use prompt_today() and prompt_answers().
revoke all on public.prompts from public, anon, authenticated;

-- A Story may answer a prompt. FK: only a real prompt day is accepted; deleting a prompt keeps the Story.
alter table public.stories add column if not exists prompt_day date references public.prompts(day) on delete set null;
create index if not exists stories_prompt_day_idx on public.stories (prompt_day, created_at desc) where prompt_day is not null;

-- 30 prompts, one per day starting today (UTC). Re-running never replaces a day that already has one.
insert into public.prompts (day, text)
select (now() at time zone 'utc')::date + (t.n - 1)::int, t.txt
from unnest(array[
  'A song for a rainy bus ride',
  'The song you play when you need courage',
  'A song that smells like your childhood home',
  'Your guilty pleasure, no excuses',
  'A song that makes you want to dance in the kitchen',
  'The best song to cry to',
  'A song for a long night drive',
  'A song your parents loved that you now love too',
  'A song you would play at your own party',
  'The first song you ever played on repeat',
  'A song for Monday morning',
  'A song that sounds like the colour orange',
  'A song you discovered by accident',
  'The best opening line in a song',
  'A song that should be in a movie',
  'A song for a road trip with friends',
  'A song that reminds you of someone you miss',
  'Your go-to gym song',
  'A song that feels like Sunday',
  'A song you can sing every word of',
  'A song from the year you were 15',
  'A song that makes you feel unstoppable',
  'The best cover you have heard',
  'A song for cooking dinner',
  'A song with the best bass line',
  'A song you wish you wrote',
  'A song for a quiet walk at sunset',
  'A song that got you through a hard time',
  'A song you want everyone to hear',
  'A song to end the night with'
]) with ordinality as t(txt, n)
on conflict (day) do nothing;

-- Today's prompt (UTC) with how many people answered. Empty result when no prompt exists for today.
create or replace function public.prompt_today()
returns table (day date, text text, answer_count bigint)
language sql stable security definer set search_path = '' as $$
  select p.day, p.text, (select count(distinct st.user_id) from public.stories st where st.prompt_day = p.day)
  from public.prompts p
  where p.day = (now() at time zone 'utc')::date;
$$;

-- Answers for one day: newest first, one per person (their latest). No ids, no emails.
create or replace function public.prompt_answers(p_day date, p_limit int default 50)
returns table (username text, color text, note text, created_at timestamptz,
               song_id text, title text, artist text, art_url text, preview_url text)
language sql stable security definer set search_path = '' as $$
  select a.username, a.color, a.note, a.created_at, a.song_id, a.title, a.artist, a.art_url, a.preview_url
  from (
    select distinct on (st.user_id) pr.username, pr.color, st.note, st.created_at,
           s.id as song_id, s.title, s.artist, s.art_url, s.preview_url
    from public.stories st
    join public.profiles pr on pr.id = st.user_id and pr.username is not null
    join public.songs s on s.id = st.song_id
    where st.prompt_day = p_day
    order by st.user_id, st.created_at desc
  ) a
  order by a.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- ---------- weekly charts ----------
-- Top songs of the last p_days days (default 7), with the rank in the p_days before that.
-- plays = number of Stories. prev_rank is null when the song was not in the earlier window.
create or replace function public.chart_songs(p_days int default 7, p_limit int default 20)
returns table (rank int, prev_rank int, plays bigint, song_id text, title text, artist text, art_url text)
language sql stable security definer set search_path = '' as $$
  with d as (select least(greatest(coalesce(p_days, 7), 1), 90) as n),
  cur as (
    select st.song_id, count(*) as plays, max(st.created_at) as last_at
    from public.stories st, d
    where st.created_at >= now() - make_interval(days => d.n)
    group by st.song_id
  ),
  prev as (
    select st.song_id, count(*) as plays, max(st.created_at) as last_at
    from public.stories st, d
    where st.created_at >= now() - make_interval(days => 2 * d.n)
      and st.created_at < now() - make_interval(days => d.n)
    group by st.song_id
  ),
  pr as (select song_id, (row_number() over (order by plays desc, last_at desc, song_id))::int as r from prev),
  cr as (select c.*, (row_number() over (order by c.plays desc, c.last_at desc, c.song_id))::int as r from cur c)
  select cr.r, pr.r, cr.plays, s.id, s.title, s.artist, s.art_url
  from cr
  join public.songs s on s.id = cr.song_id
  left join pr on pr.song_id = cr.song_id
  order by cr.r
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

create or replace function public.chart_artists(p_days int default 7, p_limit int default 10)
returns table (rank int, prev_rank int, plays bigint, artist text, art_url text)
language sql stable security definer set search_path = '' as $$
  with d as (select least(greatest(coalesce(p_days, 7), 1), 90) as n),
  cur as (
    select lower(btrim(s.artist)) as k, min(s.artist) as artist, count(*) as plays,
           max(st.created_at) as last_at, (array_agg(s.art_url order by st.created_at desc))[1] as art_url
    from public.stories st join public.songs s on s.id = st.song_id, d
    where st.created_at >= now() - make_interval(days => d.n)
    group by lower(btrim(s.artist))
  ),
  prev as (
    select lower(btrim(s.artist)) as k, count(*) as plays, max(st.created_at) as last_at
    from public.stories st join public.songs s on s.id = st.song_id, d
    where st.created_at >= now() - make_interval(days => 2 * d.n)
      and st.created_at < now() - make_interval(days => d.n)
    group by lower(btrim(s.artist))
  ),
  pr as (select k, (row_number() over (order by plays desc, last_at desc, k))::int as r from prev),
  cr as (select c.*, (row_number() over (order by c.plays desc, c.last_at desc, c.k))::int as r from cur c)
  select cr.r, pr.r, cr.plays, cr.artist, cr.art_url
  from cr left join pr on pr.k = cr.k
  order by cr.r
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

-- ---------- grants ----------
-- Supabase grants EXECUTE to anon and authenticated by default; "from public" alone does not remove that.
-- Revoke everything, then grant only what is meant: all four are public reads (pages work signed out).
revoke all on function public.prompt_today() from public, anon, authenticated;
revoke all on function public.prompt_answers(date, int) from public, anon, authenticated;
revoke all on function public.chart_songs(int, int) from public, anon, authenticated;
revoke all on function public.chart_artists(int, int) from public, anon, authenticated;
grant execute on function public.prompt_today() to anon, authenticated;
grant execute on function public.prompt_answers(date, int) to anon, authenticated;
grant execute on function public.chart_songs(int, int) to anon, authenticated;
grant execute on function public.chart_artists(int, int) to anon, authenticated;

-- Checks:
--   select * from public.prompt_today();
--   select * from public.chart_songs(7, 20);
--   -- manual count for the top song:
--   select song_id, count(*) from public.stories where created_at >= now() - interval '7 days' group by 1 order by 2 desc limit 5;
--   select * from public.prompt_answers((now() at time zone 'utc')::date, 50);
