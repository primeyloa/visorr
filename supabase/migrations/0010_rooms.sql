-- Rooms: genre rooms (seeded from songs.genre) and user-made rooms.
-- Run in the Supabase SQL editor after 0009. Idempotent: safe to re-run. Deletes nothing.
--
-- Access model
--   * Tables rooms and room_members: RLS on. No client can read or write rooms directly (grants revoked),
--     so creator ids never leak. All reads and writes go through the functions below.
--   * room_members: a signed-in user may read their OWN rows (needed by the stories insert policy).
--   * Reads (list, feed, members, top songs) are public RPCs and return no emails and no user ids.
--   * Writes (create, join, leave, delete, sync) are for signed-in users only.
--   * stories insert policy: a Story may carry room_id only if the author is a member of that room.
--   * Deleting a room keeps its Stories (stories.room_id is set null).

-- ---------- tables ----------
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,30}$'),
  name text not null check (char_length(name) between 3 and 40 and name !~ '[[:cntrl:]]'),
  kind text not null check (kind in ('genre', 'user')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.rooms enable row level security;
revoke all on public.rooms from public, anon, authenticated;

create table if not exists public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists room_members_user_idx on public.room_members (user_id);
alter table public.room_members enable row level security;
revoke all on public.room_members from public, anon, authenticated;
grant select on public.room_members to authenticated;
drop policy if exists "room_members read own" on public.room_members;
create policy "room_members read own" on public.room_members for select to authenticated using (user_id = auth.uid());

-- One user-made room per user per UTC day. The index closes the race between two requests.
create unique index if not exists rooms_one_per_day_idx
  on public.rooms (created_by, ((created_at at time zone 'utc')::date)) where kind = 'user';

-- ---------- stories.room_id ----------
alter table public.stories add column if not exists room_id uuid references public.rooms (id) on delete set null;
create index if not exists stories_room_idx on public.stories (room_id, created_at desc) where room_id is not null;

-- Same rule as before (own rows only) plus: a room Story needs membership.
drop policy if exists "stories insert own" on public.stories;
create policy "stories insert own" on public.stories for insert to authenticated
  with check (
    auth.uid() = user_id
    and (
      stories.room_id is null
      or exists (select 1 from public.room_members m where m.room_id = stories.room_id and m.user_id = auth.uid())
    )
  );

-- ---------- reads (public) ----------
-- Rooms with counts and a cover (latest Story art in the room, else latest song of the genre).
create or replace function public.room_list(p_limit int default 100)
returns table (slug text, name text, kind text, member_count bigint, story_count bigint, art_url text, is_member boolean)
language sql stable security definer set search_path = '' as $$
  select r.slug, r.name, r.kind,
         (select count(*) from public.room_members m where m.room_id = r.id),
         (select count(*) from public.stories st where st.room_id = r.id),
         coalesce(
           (select s.art_url from public.stories st join public.songs s on s.id = st.song_id
             where st.room_id = r.id and s.art_url is not null order by st.created_at desc limit 1),
           (select s.art_url from public.songs s
             where r.kind = 'genre' and lower(s.genre) = lower(r.name) and s.art_url is not null
             order by s.created_at desc limit 1)
         ),
         coalesce(exists (select 1 from public.room_members m where m.room_id = r.id and m.user_id = auth.uid()), false)
  from public.rooms r
  order by 4 desc, 5 desc, r.created_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

-- One room. creator is a username (never an id). is_owner is true for the signed-in creator.
create or replace function public.room_get(p_slug text)
returns table (slug text, name text, kind text, created_at timestamptz, member_count bigint,
               creator text, is_member boolean, is_owner boolean)
language sql stable security definer set search_path = '' as $$
  select r.slug, r.name, r.kind, r.created_at,
         (select count(*) from public.room_members m where m.room_id = r.id),
         (select pr.username from public.profiles pr where pr.id = r.created_by),
         coalesce(exists (select 1 from public.room_members m where m.room_id = r.id and m.user_id = auth.uid()), false),
         coalesce(r.created_by = auth.uid(), false)
  from public.rooms r
  where r.slug = p_slug;
$$;

-- Room feed, newest first. No memo paths, no ids except the story id (needed for reactions).
create or replace function public.room_feed(p_slug text, p_limit int default 40)
returns table (story_id uuid, username text, color text, note text, created_at timestamptz,
               song_id text, title text, artist text, art_url text, preview_url text)
language sql stable security definer set search_path = '' as $$
  select st.id, pr.username, pr.color, st.note, st.created_at, s.id, s.title, s.artist, s.art_url, s.preview_url
  from public.rooms r
  join public.stories st on st.room_id = r.id
  join public.profiles pr on pr.id = st.user_id and pr.username is not null
  join public.songs s on s.id = st.song_id
  where r.slug = p_slug
  order by st.created_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100);
$$;

-- Top songs in the room over the last p_days days (default 7).
create or replace function public.room_top_songs(p_slug text, p_days int default 7, p_limit int default 10)
returns table (song_id text, title text, artist text, art_url text, preview_url text, plays bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.title, s.artist, s.art_url, s.preview_url, count(*) as plays
  from public.rooms r
  join public.stories st on st.room_id = r.id
  join public.songs s on s.id = st.song_id
  where r.slug = p_slug
    and st.created_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 90))
  group by s.id
  order by plays desc, max(st.created_at) desc, s.id
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

-- Members by username, newest first. Members without a username are skipped.
create or replace function public.room_members_list(p_slug text, p_limit int default 30)
returns table (username text, color text, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select pr.username, pr.color, m.joined_at
  from public.rooms r
  join public.room_members m on m.room_id = r.id
  join public.profiles pr on pr.id = m.user_id and pr.username is not null
  where r.slug = p_slug
  order by m.joined_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- ---------- writes (signed in only) ----------
-- Slug to room id, for the post route. Null when there is no such room.
create or replace function public.room_resolve(p_slug text)
returns uuid
language sql stable security definer set search_path = '' as $$
  select r.id from public.rooms r where r.slug = p_slug and auth.uid() is not null;
$$;

-- Rooms the signed-in user belongs to (for the "Post into a room" selector).
create or replace function public.my_rooms()
returns table (slug text, name text, kind text)
language sql stable security definer set search_path = '' as $$
  select r.slug, r.name, r.kind
  from public.room_members m join public.rooms r on r.id = m.room_id
  where m.user_id = auth.uid()
  order by r.kind, r.name;
$$;

-- Create a user room and join it. Errors: not_signed_in, bad_slug, bad_name, slug_taken, one_per_day.
create or replace function public.create_room(p_slug text, p_name text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  rid uuid;
  nm text := btrim(coalesce(p_name, ''));
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_slug is null or p_slug !~ '^[a-z0-9-]{3,30}$' then raise exception 'bad_slug'; end if;
  if char_length(nm) not between 3 and 40 or nm ~ '[[:cntrl:]]' then raise exception 'bad_name'; end if;
  if exists (select 1 from public.rooms r where r.created_by = uid and r.kind = 'user'
             and (r.created_at at time zone 'utc')::date = (now() at time zone 'utc')::date) then
    raise exception 'one_per_day';
  end if;
  begin
    insert into public.rooms (slug, name, kind, created_by) values (p_slug, nm, 'user', uid) returning id into rid;
  exception
    when unique_violation then
      -- Either the slug is taken or the per-day index fired in a race.
      if exists (select 1 from public.rooms r where r.slug = p_slug) then raise exception 'slug_taken'; end if;
      raise exception 'one_per_day';
  end;
  insert into public.room_members (room_id, user_id) values (rid, uid) on conflict do nothing;
  return p_slug;
end;
$$;

create or replace function public.join_room(p_slug text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select r.id into rid from public.rooms r where r.slug = p_slug;
  if rid is null then raise exception 'no_room'; end if;
  insert into public.room_members (room_id, user_id) values (rid, auth.uid()) on conflict do nothing;
  return true;
end;
$$;

create or replace function public.leave_room(p_slug text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.room_members m
   using public.rooms r
   where r.slug = p_slug and m.room_id = r.id and m.user_id = auth.uid();
  return true;
end;
$$;

-- Creator only, user rooms only. Stories stay (room_id becomes null). Members rows go with the room.
create or replace function public.delete_room(p_slug text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.rooms r where r.slug = p_slug and r.kind = 'user' and r.created_by = auth.uid();
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not_allowed'; end if;
  return true;
end;
$$;

-- Makes sure every genre in songs has a room. Idempotent. Genre rooms have no owner and cannot be deleted.
create or replace function public.sync_genre_rooms()
returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  with g as (
    select min(btrim(s.genre)) as name
    from public.songs s
    where s.genre is not null and btrim(s.genre) <> ''
    group by lower(btrim(s.genre))
  ), r as (
    select left(g.name, 40) as name,
           btrim(regexp_replace(lower(replace(g.name, '&', 'and')), '[^a-z0-9]+', '-', 'g'), '-') as slug
    from g
  )
  insert into public.rooms (slug, name, kind)
  select left(r.slug, 30), r.name, 'genre' from r
  where char_length(left(r.slug, 30)) >= 3 and char_length(r.name) >= 3
  on conflict (slug) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Seed once now (as the SQL editor user). Same statement as sync_genre_rooms without the sign-in check.
insert into public.rooms (slug, name, kind)
select left(r.slug, 30), r.name, 'genre'
from (
  select left(g.name, 40) as name,
         btrim(regexp_replace(lower(replace(g.name, '&', 'and')), '[^a-z0-9]+', '-', 'g'), '-') as slug
  from (
    select min(btrim(s.genre)) as name
    from public.songs s
    where s.genre is not null and btrim(s.genre) <> ''
    group by lower(btrim(s.genre))
  ) g
) r
where char_length(left(r.slug, 30)) >= 3 and char_length(r.name) >= 3
on conflict (slug) do nothing;

-- ---------- grants ----------
-- Supabase grants EXECUTE to anon and authenticated by default; "from public" alone does not remove that.
-- Revoke everything on every function, then grant only what is meant.
revoke all on function public.room_list(int) from public, anon, authenticated;
revoke all on function public.room_get(text) from public, anon, authenticated;
revoke all on function public.room_feed(text, int) from public, anon, authenticated;
revoke all on function public.room_top_songs(text, int, int) from public, anon, authenticated;
revoke all on function public.room_members_list(text, int) from public, anon, authenticated;
revoke all on function public.room_resolve(text) from public, anon, authenticated;
revoke all on function public.my_rooms() from public, anon, authenticated;
revoke all on function public.create_room(text, text) from public, anon, authenticated;
revoke all on function public.join_room(text) from public, anon, authenticated;
revoke all on function public.leave_room(text) from public, anon, authenticated;
revoke all on function public.delete_room(text) from public, anon, authenticated;
revoke all on function public.sync_genre_rooms() from public, anon, authenticated;

-- Public reads (pages work signed out).
grant execute on function public.room_list(int) to anon, authenticated;
grant execute on function public.room_get(text) to anon, authenticated;
grant execute on function public.room_feed(text, int) to anon, authenticated;
grant execute on function public.room_top_songs(text, int, int) to anon, authenticated;
grant execute on function public.room_members_list(text, int) to anon, authenticated;
-- Signed-in only.
grant execute on function public.room_resolve(text) to authenticated;
grant execute on function public.my_rooms() to authenticated;
grant execute on function public.create_room(text, text) to authenticated;
grant execute on function public.join_room(text) to authenticated;
grant execute on function public.leave_room(text) to authenticated;
grant execute on function public.delete_room(text) to authenticated;
grant execute on function public.sync_genre_rooms() to authenticated;

-- Checks (as anon with the publishable key):
--   rpc/room_list works; rpc/create_room, join_room, my_rooms, room_resolve, sync_genre_rooms -> 401 permission denied.
--   GET /rest/v1/rooms and /rest/v1/room_members -> 401 permission denied.
