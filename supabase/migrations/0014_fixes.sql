-- Small fixes: hide the admin flag, safer delete_room, prompts that never run out, per-user chart cap.
-- Run in the Supabase SQL editor after 0013. Safe to re-run. Deletes nothing.

-- ---------- 1. other users must not read profiles.is_admin ----------
-- Column-level select: every column EXCEPT is_admin. Columns come from 0001, 0005, 0006b.
-- A column added later needs its own grant (select (col) ... to authenticated).
-- All server functions that read profiles are security definer, so they are not affected.
revoke select on public.profiles from anon, authenticated;
grant select (id, username, created_at, bio, color, fav_genres, username_changed_at) on public.profiles to authenticated;

-- The caller's own flag, and nobody else's.
create or replace function public.my_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;
revoke all on function public.my_is_admin() from public, anon, authenticated;
grant execute on function public.my_is_admin() to authenticated;

-- RLS policies run as the caller, so the grant stays. It now answers only for the caller's own uid:
-- any other uid gets false, so nobody can probe who is an admin.
create or replace function public.is_admin(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select uid is not null and uid = auth.uid()
     and coalesce((select p.is_admin from public.profiles p where p.id = uid), false);
$$;
revoke all on function public.is_admin(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(uuid) to authenticated;

-- ---------- 3. delete_room: admin may delete user rooms only, genre rooms never ----------
create or replace function public.delete_room(p_slug text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if public.is_admin(auth.uid()) then
    delete from public.rooms r where r.slug = p_slug and r.kind = 'user';
  else
    delete from public.rooms r where r.slug = p_slug and r.kind = 'user' and r.created_by = auth.uid();
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not_allowed'; end if;
  return true;
end;
$$;
revoke all on function public.delete_room(text) from public, anon, authenticated;
grant execute on function public.delete_room(text) to authenticated;

-- ---------- 4. daily prompts never run out ----------
-- A day with no row gets one, copied from the base prompts in day order: index = day-of-year modulo count.
-- Base prompts are the rows not marked rotated. Stories keep working: prompt_day needs a real row.
-- Mirrors rotatedPromptIndex() in src/lib/charts/rules.ts.
alter table public.prompts add column if not exists rotated boolean not null default false;

create or replace function public.prompt_today()
returns table (day date, text text, answer_count bigint)
language plpgsql volatile security definer set search_path = '' as $$
declare today date := (now() at time zone 'utc')::date;
begin
  if not exists (select 1 from public.prompts p where p.day = today) then
    insert into public.prompts (day, text, rotated)
    select today, b.text, true
    from (select p.text, (row_number() over (order by p.day) - 1) as k
          from public.prompts p where not p.rotated) b
    where b.k = extract(doy from today)::int % greatest((select count(*) from public.prompts where not rotated), 1)
    on conflict on constraint prompts_pkey do nothing;
  end if;
  return query
    select p.day, p.text, (select count(distinct st.user_id) from public.stories st where st.prompt_day = p.day)
    from public.prompts p where p.day = today;
end;
$$;
revoke all on function public.prompt_today() from public, anon, authenticated;
grant execute on function public.prompt_today() to anon, authenticated;

-- ---------- 5. charts: one user counts at most 3 times per song (and per artist) ----------
-- Mirrors CHART_USER_CAP in src/lib/charts/rules.ts. Change both together.
create or replace function public.chart_songs(p_days int default 7, p_limit int default 20)
returns table (rank int, prev_rank int, plays bigint, song_id text, title text, artist text, art_url text)
language sql stable security definer set search_path = '' as $$
  with d as (select least(greatest(coalesce(p_days, 7), 1), 90) as n),
  cur_u as (
    select st.song_id, st.user_id, count(*) as c, max(st.created_at) as last_at
    from public.stories st, d
    where st.created_at >= now() - make_interval(days => d.n)
    group by st.song_id, st.user_id
  ),
  cur as (select song_id, sum(least(c, 3)) as plays, max(last_at) as last_at from cur_u group by song_id),
  prev_u as (
    select st.song_id, st.user_id, count(*) as c, max(st.created_at) as last_at
    from public.stories st, d
    where st.created_at >= now() - make_interval(days => 2 * d.n)
      and st.created_at < now() - make_interval(days => d.n)
    group by st.song_id, st.user_id
  ),
  prev as (select song_id, sum(least(c, 3)) as plays, max(last_at) as last_at from prev_u group by song_id),
  pr as (select song_id, (row_number() over (order by plays desc, last_at desc, song_id))::int as r from prev),
  cr as (select c.*, (row_number() over (order by c.plays desc, c.last_at desc, c.song_id))::int as r from cur c)
  select cr.r, pr.r, cr.plays::bigint, s.id, s.title, s.artist, s.art_url
  from cr
  join public.songs s on s.id = cr.song_id
  left join pr on pr.song_id = cr.song_id
  order by cr.r
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
revoke all on function public.chart_songs(int, int) from public, anon, authenticated;
grant execute on function public.chart_songs(int, int) to anon, authenticated;

create or replace function public.chart_artists(p_days int default 7, p_limit int default 10)
returns table (rank int, prev_rank int, plays bigint, artist text, art_url text)
language sql stable security definer set search_path = '' as $$
  with d as (select least(greatest(coalesce(p_days, 7), 1), 90) as n),
  cur_u as (
    select lower(btrim(s.artist)) as k, st.user_id, min(s.artist) as artist, count(*) as c,
           max(st.created_at) as last_at, (array_agg(s.art_url order by st.created_at desc))[1] as art_url
    from public.stories st join public.songs s on s.id = st.song_id, d
    where st.created_at >= now() - make_interval(days => d.n)
    group by lower(btrim(s.artist)), st.user_id
  ),
  cur as (
    select k, min(artist) as artist, sum(least(c, 3)) as plays, max(last_at) as last_at,
           (array_agg(art_url order by last_at desc))[1] as art_url
    from cur_u group by k
  ),
  prev_u as (
    select lower(btrim(s.artist)) as k, st.user_id, count(*) as c, max(st.created_at) as last_at
    from public.stories st join public.songs s on s.id = st.song_id, d
    where st.created_at >= now() - make_interval(days => 2 * d.n)
      and st.created_at < now() - make_interval(days => d.n)
    group by lower(btrim(s.artist)), st.user_id
  ),
  prev as (select k, sum(least(c, 3)) as plays, max(last_at) as last_at from prev_u group by k),
  pr as (select k, (row_number() over (order by plays desc, last_at desc, k))::int as r from prev),
  cr as (select c.*, (row_number() over (order by c.plays desc, c.last_at desc, c.k))::int as r from cur c)
  select cr.r, pr.r, cr.plays::bigint, cr.artist, cr.art_url
  from cr left join pr on pr.k = cr.k
  order by cr.r
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;
revoke all on function public.chart_artists(int, int) from public, anon, authenticated;
grant execute on function public.chart_artists(int, int) to anon, authenticated;

-- Checks by hand (as a signed-in non-admin): select is_admin from public.profiles;  -> permission denied
--                                            select public.my_is_admin();           -> false
