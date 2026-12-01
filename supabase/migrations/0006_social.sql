-- S2 Social: reactions, comments (one reply level), follows, song page and people reads.
-- Run in the Supabase SQL editor after 0005. Safe to re-run. Does not touch existing rows.

-- ---------- username changes: 1 per 14 days (first set is free) ----------
alter table public.profiles add column if not exists username_changed_at timestamptz;

-- The trigger owns username_changed_at: clients cannot set it. Changing an existing username
-- inside 14 days of the last change fails with errcode P0003.
create or replace function public.profiles_username_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.username_changed_at := null;
  elsif old.username is not null and new.username is distinct from old.username then
    if old.username_changed_at is not null and old.username_changed_at > now() - interval '14 days' then
      raise exception 'You can change your username again on %', to_char((old.username_changed_at + interval '14 days') at time zone 'utc', 'DD Mon YYYY')
        using errcode = 'P0003';
    end if;
    new.username_changed_at := now();
  else
    new.username_changed_at := old.username_changed_at;
  end if;
  return new;
end $$;
drop trigger if exists profiles_username_guard_trg on public.profiles;
create trigger profiles_username_guard_trg before insert or update on public.profiles
  for each row execute function public.profiles_username_guard();

-- ---------- reactions: one per user per Story ----------
create table if not exists public.reactions (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('fire', 'heart', 'cry', 'dance')),
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);
alter table public.reactions enable row level security;
drop policy if exists "reactions readable" on public.reactions;
drop policy if exists "reactions insert own" on public.reactions;
drop policy if exists "reactions update own" on public.reactions;
drop policy if exists "reactions delete own" on public.reactions;
create policy "reactions readable" on public.reactions for select to authenticated using (true);
create policy "reactions insert own" on public.reactions for insert to authenticated with check (auth.uid() = user_id);
create policy "reactions update own" on public.reactions for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reactions delete own" on public.reactions for delete to authenticated using (auth.uid() = user_id);

create or replace view public.story_reaction_counts with (security_invoker = true) as
  select story_id, kind, count(*)::int as n from public.reactions group by story_id, kind;

-- ---------- comments: top level + one reply level ----------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 280),
  created_at timestamptz not null default now()
);
create index if not exists comments_story_idx on public.comments (story_id, created_at);
alter table public.comments enable row level security;
drop policy if exists "comments readable" on public.comments;
drop policy if exists "comments insert own" on public.comments;
drop policy if exists "comments delete own" on public.comments;
create policy "comments readable" on public.comments for select to authenticated using (true);
create policy "comments insert own" on public.comments for insert to authenticated with check (auth.uid() = user_id);
create policy "comments delete own" on public.comments for delete to authenticated using (auth.uid() = user_id);

-- Parent must be a top-level comment on the same Story. One comment per 5 seconds per user.
create or replace function public.comments_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare par record;
begin
  if new.parent_id is not null then
    select story_id, parent_id into par from public.comments where id = new.parent_id;
    if not found or par.story_id <> new.story_id then
      raise exception 'Reply must be on the same Story' using errcode = 'P0001';
    end if;
    if par.parent_id is not null then
      raise exception 'Replies go one level deep' using errcode = 'P0001';
    end if;
  end if;
  if exists (select 1 from public.comments where user_id = new.user_id and created_at > now() - interval '5 seconds') then
    raise exception 'Slow down' using errcode = 'P0002';
  end if;
  return new;
end $$;
drop trigger if exists comments_guard_trg on public.comments;
create trigger comments_guard_trg before insert on public.comments
  for each row execute function public.comments_guard();

-- ---------- follows ----------
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  followee_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on public.follows (followee_id);
alter table public.follows enable row level security;
drop policy if exists "follows readable" on public.follows;
drop policy if exists "follows insert own" on public.follows;
drop policy if exists "follows delete own" on public.follows;
create policy "follows readable" on public.follows for select to authenticated using (true);
create policy "follows insert own" on public.follows for insert to authenticated with check (auth.uid() = follower_id);
create policy "follows delete own" on public.follows for delete to authenticated using (auth.uid() = follower_id);

-- ---------- public reads (work signed out; return no ids of users, no email) ----------
-- Reaction counts and comment count for a list of Stories (max 100).
create or replace function public.story_social(p_ids uuid[])
returns table (story_id uuid, kind text, n int, comments int)
language sql stable security definer set search_path = '' as $$
  with ids as (select distinct unnest(p_ids[1:100]) as id),
  r as (select rc.story_id, rc.kind, count(*)::int as n from public.reactions rc
        where rc.story_id in (select id from ids) group by rc.story_id, rc.kind),
  c as (select cm.story_id, count(*)::int as n from public.comments cm
        where cm.story_id in (select id from ids) group by cm.story_id)
  select ids.id, r.kind, coalesce(r.n, 0), coalesce(c.n, 0)
  from ids left join r on r.story_id = ids.id left join c on c.story_id = ids.id;
$$;
revoke all on function public.story_social(uuid[]) from public;
grant execute on function public.story_social(uuid[]) to anon, authenticated;

create or replace function public.follow_counts(p_username text)
returns table (followers bigint, following bigint)
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.follows f where f.followee_id = p.id),
         (select count(*) from public.follows f where f.follower_id = p.id)
  from public.profiles p where lower(p.username) = lower(p_username);
$$;
revoke all on function public.follow_counts(text) from public;
grant execute on function public.follow_counts(text) to anon, authenticated;

-- Every Story of one song, newest first. Empty result means the song has no Story.
create or replace function public.song_stories(p_song_id text)
returns table (story_id uuid, username text, color text, note text, created_at timestamptz,
               song_id text, title text, artist text, album text, art_url text, preview_url text)
language sql stable security definer set search_path = '' as $$
  select st.id, p.username, p.color, st.note, st.created_at, s.id, s.title, s.artist, s.album, s.art_url, s.preview_url
  from public.stories st
  join public.songs s on s.id = st.song_id
  left join public.profiles p on p.id = st.user_id
  where st.song_id = p_song_id
  order by st.created_at desc
  limit 100;
$$;
revoke all on function public.song_stories(text) from public;
grant execute on function public.song_stories(text) to anon, authenticated;

-- Newest users with a username, for the "find people" list.
create or replace function public.newest_users(p_limit int default 5)
returns table (username text, color text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.username, p.color, p.created_at from public.profiles p
  where p.username is not null
  order by p.created_at desc
  limit greatest(1, least(coalesce(p_limit, 5), 30));
$$;
revoke all on function public.newest_users(int) from public;
grant execute on function public.newest_users(int) to anon, authenticated;
