-- Smart picks: recent searches (for picks), trending songs, and the export/delete updates.
-- Run in the Supabase SQL editor after 0015. Safe to re-run. Deletes nothing when run.
-- Every function reads the caller from auth.uid(); none takes a user id.

-- ---------- 1. switch: use my searches for picks (default on) ----------
alter table public.user_settings add column if not exists suggest_searches boolean not null default true;

-- ---------- 2. search history: own rows only, written by a function ----------
create table if not exists public.search_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  qkey text not null,
  q text not null check (char_length(q) between 2 and 100),
  last_at timestamptz not null default now(),
  primary key (user_id, qkey)
);
create index if not exists search_history_recent_idx on public.search_history (user_id, last_at desc);
alter table public.search_history enable row level security;
revoke all on public.search_history from public, anon, authenticated;
grant select, delete on public.search_history to authenticated;
drop policy if exists "search history read own" on public.search_history;
drop policy if exists "search history delete own" on public.search_history;
create policy "search history read own" on public.search_history for select to authenticated using (user_id = auth.uid());
create policy "search history delete own" on public.search_history for delete to authenticated using (user_id = auth.uid());

-- Saves one search for the caller. Does nothing when the switch is off. Keeps the newest 200 (newest wins, same text once).
create or replace function public.search_record(p_q text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  clean text := btrim(regexp_replace(coalesce(p_q, ''), '[[:cntrl:]\s]+', ' ', 'g'));
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if char_length(clean) < 2 or char_length(clean) > 100 then return; end if;
  if not coalesce((select s.suggest_searches from public.user_settings s where s.user_id = uid), true) then return; end if;
  insert into public.search_history (user_id, qkey, q) values (uid, lower(clean), clean)
  on conflict (user_id, qkey) do update set q = excluded.q, last_at = now();
  delete from public.search_history h
  where h.user_id = uid and h.qkey in (
    select x.qkey from public.search_history x where x.user_id = uid order by x.last_at desc offset 200);
end $$;

create or replace function public.search_recent(p_limit int default 10)
returns table (q text) language sql stable security definer set search_path = '' as $$
  select h.q from public.search_history h
  where h.user_id = auth.uid()
    and coalesce((select s.suggest_searches from public.user_settings s where s.user_id = auth.uid()), true)
  order by h.last_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

create or replace function public.search_clear()
returns void language sql security definer set search_path = '' as $$
  delete from public.search_history where user_id = auth.uid();
$$;

-- ---------- 3. trending songs ----------
-- p_scope: 'room' (p_key = room slug), 'genre' (p_key = genre name) or 'all'. Window 1..30 days.
-- Score = people who posted it + half a point per other person who reacted. One person counts once per song
-- and at most 3 songs per person count, so one user cannot dominate. People who left Taste Monster
-- matches (hide_from_monster) are left out. Returns song data and counts only.
create or replace function public.trending_songs(p_scope text, p_key text default null, p_days int default 7, p_limit int default 10)
returns table (song_id text, title text, artist text, genre text, art_url text, preview_url text, score numeric, posters bigint)
language sql stable security definer set search_path = '' as $$
  with win as (select now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 30)) as since),
  mine as (
    select st.id as story_id, st.user_id, st.song_id, st.created_at,
           row_number() over (partition by st.user_id order by st.created_at desc) as rn
    from public.stories st
    join public.songs so on so.id = st.song_id
    left join public.rooms r on r.id = st.room_id
    where st.created_at >= (select since from win)
      and auth.uid() is not null
      and not coalesce((select s.hide_from_monster from public.user_settings s where s.user_id = st.user_id), false)
      and case p_scope
            when 'room' then r.slug = p_key
            when 'genre' then lower(so.genre) = lower(p_key)
            when 'all' then true
            else false end
  ),
  capped as (select * from mine where rn <= 3),
  agg as (
    select c.song_id,
           count(distinct c.user_id) as posters,
           count(distinct rx.user_id) filter (where rx.user_id <> c.user_id) as reactors
    from capped c
    left join public.reactions rx on rx.story_id = c.story_id
    group by c.song_id
  )
  select so.id, so.title, so.artist, so.genre, so.art_url, so.preview_url,
         (a.posters + 0.5 * a.reactors)::numeric, a.posters
  from agg a join public.songs so on so.id = a.song_id
  order by (a.posters + 0.5 * a.reactors) desc, so.id
  limit least(greatest(coalesce(p_limit, 10), 1), 30);
$$;

-- The caller's own rooms, each with its hottest songs this week (up to 3 per room).
create or replace function public.my_rooms_trending(p_days int default 7)
returns table (room_slug text, room_name text, song_id text, title text, artist text, genre text, art_url text, preview_url text, score numeric)
language sql stable security definer set search_path = '' as $$
  select r.slug, r.name, t.song_id, t.title, t.artist, t.genre, t.art_url, t.preview_url, t.score
  from public.room_members m
  join public.rooms r on r.id = m.room_id
  cross join lateral public.trending_songs('room', r.slug, p_days, 3) t
  where m.user_id = auth.uid()
  order by t.score desc, r.slug
  limit 30;
$$;

-- ---------- 4. export and delete know about search history ----------
-- Same signatures and bodies as 0015, plus search_history.
create or replace function public.export_my_data()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select jsonb_build_object('username', p.username, 'bio', p.bio, 'color', p.color,
                  'fav_genres', p.fav_genres, 'created_at', p.created_at) from public.profiles p where p.id = uid),
    'settings', (select to_jsonb(s) - 'user_id' from public.user_settings s where s.user_id = uid),
    'stories', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at) from public.stories s where s.user_id = uid), '[]'),
    'comments', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.comments c where c.user_id = uid), '[]'),
    'reactions', coalesce((select jsonb_agg(to_jsonb(r)) from public.reactions r where r.user_id = uid), '[]'),
    'following', coalesce((select jsonb_agg(f.followee_id) from public.follows f where f.follower_id = uid), '[]'),
    'followers_count', (select count(*) from public.follows f where f.followee_id = uid),
    'rooms', coalesce((select jsonb_agg(m.room_id) from public.room_members m where m.user_id = uid), '[]'),
    'notifications', coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at) from public.notifications n where n.user_id = uid), '[]'),
    'spotify_linked', exists (select 1 from public.spotify_links l where l.user_id = uid),
    'search_history', coalesce((select jsonb_agg(jsonb_build_object('q', h.q, 'at', h.last_at) order by h.last_at desc)
                                from public.search_history h where h.user_id = uid), '[]')
  );
end $$;
revoke all on function public.export_my_data() from public, anon, authenticated;
grant execute on function public.export_my_data() to authenticated;

create or replace function public.delete_my_content()
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if public.is_admin(uid) then raise exception 'admin_account'; end if;
  delete from public.notifications where user_id = uid or actor_id = uid;
  delete from public.stories where user_id = uid;       -- reactions and comments on them go too
  delete from public.comments where user_id = uid;
  delete from public.reactions where user_id = uid;
  delete from public.follows where follower_id = uid or followee_id = uid;
  delete from public.room_members where user_id = uid;
  delete from public.rooms where created_by = uid and kind = 'user';
  delete from public.spotify_links where user_id = uid;
  delete from public.search_history where user_id = uid;
  delete from public.user_settings where user_id = uid;
  delete from public.profiles where id = uid;
  return true;
end $$;
revoke all on function public.delete_my_content() from public, anon, authenticated;
grant execute on function public.delete_my_content() to authenticated;

-- ---------- 5. grants: signed-in only, never anon ----------
revoke all on function public.search_record(text) from public, anon, authenticated;
revoke all on function public.search_recent(int) from public, anon, authenticated;
revoke all on function public.search_clear() from public, anon, authenticated;
revoke all on function public.trending_songs(text, text, int, int) from public, anon, authenticated;
revoke all on function public.my_rooms_trending(int) from public, anon, authenticated;
grant execute on function public.search_record(text) to authenticated;
grant execute on function public.search_recent(int) to authenticated;
grant execute on function public.search_clear() to authenticated;
grant execute on function public.trending_songs(text, text, int, int) to authenticated;
grant execute on function public.my_rooms_trending(int) to authenticated;

-- Checks by hand (as anon with the publishable key, each must give 401/403):
--   rpc/search_record, rpc/search_recent, rpc/search_clear, rpc/trending_songs, rpc/my_rooms_trending, rest/v1/search_history
