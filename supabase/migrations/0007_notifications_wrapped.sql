-- S3 Alive: notifications (bell), Wrapped stats, best-match candidates.
-- Run in the Supabase SQL editor after 0006. Safe to re-run. Does not touch existing rows.

-- ---------- notifications ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,   -- who gets it
  actor_id uuid not null references auth.users(id) on delete cascade,  -- who did it
  kind text not null check (kind in ('follow', 'reaction', 'comment', 'reply')),
  story_id uuid references public.stories(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (user_id <> actor_id)
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Own rows only. No insert/update policy: rows are made by the triggers below and
-- marked read by notifications_mark_read(). Clients cannot forge a notification.
alter table public.notifications enable row level security;
drop policy if exists "notifications read own" on public.notifications;
drop policy if exists "notifications delete own" on public.notifications;
create policy "notifications read own" on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy "notifications delete own" on public.notifications for delete to authenticated using (auth.uid() = user_id);
revoke all on public.notifications from anon;

-- Shared insert. Never raises: a notification problem must not undo the action that caused it.
-- Skips your own actions and exact repeats (follow/unfollow/follow, react/unreact/react).
create or replace function public.notify_add(p_user uuid, p_actor uuid, p_kind text, p_story uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_actor is null or p_user = p_actor then return; end if;
  if p_kind in ('follow', 'reaction') and exists (
    select 1 from public.notifications n
    where n.user_id = p_user and n.actor_id = p_actor and n.kind = p_kind
      and n.story_id is not distinct from p_story
  ) then return; end if;
  insert into public.notifications (user_id, actor_id, kind, story_id) values (p_user, p_actor, p_kind, p_story);
exception when others then
  raise warning 'notify_add failed: %', sqlerrm;
end $$;
revoke all on function public.notify_add(uuid, uuid, text, uuid) from public;

create or replace function public.notify_on_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform public.notify_add(new.followee_id, new.follower_id, 'follow', null);
  exception when others then
    raise warning 'notify_on_follow failed: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.notify_on_follow() from public;
drop trigger if exists notify_follow_trg on public.follows;
create trigger notify_follow_trg after insert on public.follows
  for each row execute function public.notify_on_follow();

-- Insert only: switching a reaction (update) or removing it (delete) makes no row and removes none.
create or replace function public.notify_on_reaction() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  begin
    select st.user_id into owner from public.stories st where st.id = new.story_id;
    perform public.notify_add(owner, new.user_id, 'reaction', new.story_id);
  exception when others then
    raise warning 'notify_on_reaction failed: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.notify_on_reaction() from public;
drop trigger if exists notify_reaction_trg on public.reactions;
create trigger notify_reaction_trg after insert on public.reactions
  for each row execute function public.notify_on_reaction();

-- Top-level comment: the Story owner gets "comment". Reply: the parent author gets "reply",
-- and the Story owner gets "comment" if they are a different person.
create or replace function public.notify_on_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; parent_author uuid;
begin
  begin
    select st.user_id into owner from public.stories st where st.id = new.story_id;
    if new.parent_id is not null then
      select c.user_id into parent_author from public.comments c where c.id = new.parent_id;
      perform public.notify_add(parent_author, new.user_id, 'reply', new.story_id);
      if owner is distinct from parent_author then
        perform public.notify_add(owner, new.user_id, 'comment', new.story_id);
      end if;
    else
      perform public.notify_add(owner, new.user_id, 'comment', new.story_id);
    end if;
  exception when others then
    raise warning 'notify_on_comment failed: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.notify_on_comment() from public;
drop trigger if exists notify_comment_trg on public.comments;
create trigger notify_comment_trg after insert on public.comments
  for each row execute function public.notify_on_comment();

-- Reads for the signed-in user only (auth.uid()). Anon gets nothing.
create or replace function public.notifications_unread_count()
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.notifications n where n.user_id = auth.uid() and n.read_at is null;
$$;
revoke all on function public.notifications_unread_count() from public;
grant execute on function public.notifications_unread_count() to authenticated;

create or replace function public.notifications_list(p_limit int default 50)
returns table (id uuid, kind text, created_at timestamptz, read_at timestamptz, actor text, actor_color text,
               story_id uuid, song_id text, title text, artist text)
language sql stable security definer set search_path = '' as $$
  select n.id, n.kind, n.created_at, n.read_at, p.username, p.color, n.story_id, s.id, s.title, s.artist
  from public.notifications n
  left join public.profiles p on p.id = n.actor_id
  left join public.stories st on st.id = n.story_id
  left join public.songs s on s.id = st.song_id
  where n.user_id = auth.uid()
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.notifications_list(int) from public;
grant execute on function public.notifications_list(int) to authenticated;

create or replace function public.notifications_mark_read()
returns void language sql volatile security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
revoke all on function public.notifications_mark_read() from public;
grant execute on function public.notifications_mark_read() to authenticated;

-- ---------- Wrapped ----------
-- Numbers for one user since p_since (null = all time). Public by username, like profiles.
-- One row. Artists are grouped ignoring case. Streak is UTC, longest run inside the window.
create or replace function public.wrapped_stats(p_username text, p_since timestamptz default null)
returns table (story_count bigint, song_count bigint, top_artist text, top_artist_n bigint,
               top_genre text, top_genre_n bigint, top_song_id text, top_song_title text,
               top_song_artist text, top_song_art text, longest_streak int, total_story_count bigint)
language sql stable security definer set search_path = '' as $$
  with u as (select p.id from public.profiles p where lower(p.username) = lower(p_username)),
  w as (
    select st.id, st.created_at, s.id as song_id, s.title, s.artist, s.art_url, s.genre
    from u join public.stories st on st.user_id = u.id
    join public.songs s on s.id = st.song_id
    where p_since is null or st.created_at >= p_since
  ),
  ta as (select min(artist) as artist, count(*) as n from w group by lower(btrim(artist)) order by count(*) desc, min(artist) limit 1),
  tg as (select min(genre) as genre, count(*) as n from w where genre is not null and btrim(genre) <> ''
         group by lower(btrim(genre)) order by count(*) desc, min(genre) limit 1),
  ts as (select song_id, min(title) as title, min(artist) as artist, min(art_url) as art, count(*) as n
         from w group by song_id order by count(*) desc, song_id limit 1),
  d as (select distinct (created_at at time zone 'utc')::date as day from w),
  g as (select day, day - (row_number() over (order by day))::int as grp from d),
  isl as (select count(*)::int as len from g group by grp)
  select (select count(*) from w), (select count(distinct song_id) from w),
         (select artist from ta), (select n from ta),
         (select genre from tg), (select n from tg),
         (select song_id from ts), (select title from ts), (select artist from ts), (select art from ts),
         coalesce((select max(len) from isl), 0),
         (select count(*) from u join public.stories st on st.user_id = u.id)
  where exists (select 1 from u);
$$;
revoke all on function public.wrapped_stats(text, timestamptz) from public;
grant execute on function public.wrapped_stats(text, timestamptz) to anon, authenticated;

-- ---------- Best matches ----------
-- Other users with songs, newest activity first, max 200. One row each, with their songs
-- (same rule as taste_monster_songs: lowest ids first, max 100) as json [{id, artist, genre}].
-- Scoring happens in the app (lib/taste-monster/score.ts) so there is one scoring rule.
create or replace function public.match_candidates(p_username text, p_limit int default 200)
returns table (username text, songs jsonb)
language sql stable security definer set search_path = '' as $$
  with lim as (select least(greatest(coalesce(p_limit, 200), 1), 200) as n),
  us as (
    select p.id, p.username, max(st.created_at) as last_at
    from public.profiles p join public.stories st on st.user_id = p.id
    where p.username is not null and lower(p.username) <> lower(coalesce(p_username, ''))
    group by p.id, p.username
    order by max(st.created_at) desc
    limit (select n from lim)
  ),
  ranked as (
    select us.username, us.last_at, s.id as song_id, s.artist, s.genre,
           row_number() over (partition by us.id order by s.id) as rn
    from us
    join (select distinct user_id, song_id from public.stories) x on x.user_id = us.id
    join public.songs s on s.id = x.song_id
  )
  select r.username, jsonb_agg(jsonb_build_object('id', r.song_id, 'artist', r.artist, 'genre', r.genre) order by r.song_id)
  from ranked r where r.rn <= 100
  group by r.username, r.last_at
  order by r.last_at desc;
$$;
revoke all on function public.match_candidates(text, int) from public;
grant execute on function public.match_candidates(text, int) to anon, authenticated;

-- Checks by hand:
--   select * from public.wrapped_stats('nova', null);
--   select username, jsonb_array_length(songs) from public.match_candidates('nova', 10);
-- Trigger safety test (does not need to be run in production): revoke insert on public.notifications
-- from postgres in a test project, then follow/react/comment: the action still succeeds, a WARNING is logged.
