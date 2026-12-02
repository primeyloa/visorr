-- Admin (master) account: no app limits, can remove any Story, comment or room.
-- Run in the Supabase SQL editor after 0011. Safe to re-run. Deletes nothing.
--
-- Rules
--   * profiles.is_admin can only be changed from the SQL editor (owner). A trigger resets it for the
--     anon and authenticated roles, on insert and on update. No app code ever writes it.
--   * public.is_admin(uid) is callable by signed-in users only. It reveals the same fact the badge shows.
--   * Admin skips: the 14-day rename wait, one new room per day, the 5-second comment gap.
--   * Admin may delete any Story, comment and room. Nobody else gains a power.
--   * The app uses no service-role key. Everything below runs under the caller's own role.

alter table public.profiles add column if not exists is_admin boolean not null default false;

-- Defense in depth. This is a no-op while a table-wide grant exists; the trigger below is the real guard.
revoke insert (is_admin), update (is_admin) on public.profiles from anon, authenticated;

-- Trigger guard. current_user is the database role: 'authenticated' / 'anon' for API calls,
-- 'postgres' in the SQL editor. Not security definer, so current_user is the caller.
create or replace function public.profiles_admin_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.is_admin := false;
    else
      new.is_admin := old.is_admin;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.profiles_admin_guard() from public, anon, authenticated;
drop trigger if exists profiles_admin_guard_trg on public.profiles;
create trigger profiles_admin_guard_trg before insert or update on public.profiles
  for each row execute function public.profiles_admin_guard();

-- Helper. security definer so it can read profiles from inside RLS policies and other functions.
create or replace function public.is_admin(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = uid), false);
$$;
revoke all on function public.is_admin(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(uuid) to authenticated;

-- ---------- the one admin ----------
-- Runs as the SQL editor owner, so the guard lets it through. If this user has not logged in yet
-- (no profile row), it changes nothing: re-run this statement after their first login.
update public.profiles p set is_admin = true
  from auth.users u
  where u.id = p.id and lower(u.email) = 'phoenixtag1@gmail.com' and p.is_admin is distinct from true;

-- ---------- username rename: admin skips the 14-day wait ----------
-- Same as 0006b, plus: old.is_admin skips the wait (the change is still stamped).
create or replace function public.profiles_username_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.username_changed_at := null;
  elsif old.username is not null and new.username is distinct from old.username then
    if not old.is_admin and old.username_changed_at is not null and old.username_changed_at > now() - interval '14 days' then
      raise exception 'You can change your username again on %', to_char((old.username_changed_at + interval '14 days') at time zone 'utc', 'DD Mon YYYY')
        using errcode = 'P0003';
    end if;
    new.username_changed_at := now();
  else
    new.username_changed_at := old.username_changed_at;
  end if;
  return new;
end $$;
revoke all on function public.profiles_username_guard() from public, anon, authenticated;

-- ---------- comments: admin skips the 5-second gap ----------
-- Same as 0006, plus the is_admin check on the gap rule.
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
  if not public.is_admin(new.user_id)
     and exists (select 1 from public.comments where user_id = new.user_id and created_at > now() - interval '5 seconds') then
    raise exception 'Slow down' using errcode = 'P0002';
  end if;
  return new;
end $$;
revoke all on function public.comments_guard() from public, anon, authenticated;

-- ---------- moderation: admin may delete any Story and comment ----------
drop policy if exists "stories delete admin" on public.stories;
create policy "stories delete admin" on public.stories for delete to authenticated
  using (public.is_admin(auth.uid()));
drop policy if exists "comments delete admin" on public.comments;
create policy "comments delete admin" on public.comments for delete to authenticated
  using (public.is_admin(auth.uid()));

-- ---------- rooms: admin skips one-per-day, may delete any room ----------
-- Rooms made by an admin are marked limit_exempt so the one-per-day index ignores them.
-- rooms has no client grants, so no client can set this column.
alter table public.rooms add column if not exists limit_exempt boolean not null default false;
drop index if exists public.rooms_one_per_day_idx;
create unique index if not exists rooms_one_per_day_idx
  on public.rooms (created_by, ((created_at at time zone 'utc')::date)) where kind = 'user' and not limit_exempt;

create or replace function public.create_room(p_slug text, p_name text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  rid uuid;
  nm text := btrim(coalesce(p_name, ''));
  adm boolean;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_slug is null or p_slug !~ '^[a-z0-9-]{3,30}$' then raise exception 'bad_slug'; end if;
  if char_length(nm) not between 3 and 40 or nm ~ '[[:cntrl:]]' then raise exception 'bad_name'; end if;
  adm := public.is_admin(uid);
  if not adm and exists (select 1 from public.rooms r where r.created_by = uid and r.kind = 'user' and not r.limit_exempt
             and (r.created_at at time zone 'utc')::date = (now() at time zone 'utc')::date) then
    raise exception 'one_per_day';
  end if;
  begin
    insert into public.rooms (slug, name, kind, created_by, limit_exempt) values (p_slug, nm, 'user', uid, adm) returning id into rid;
  exception
    when unique_violation then
      if exists (select 1 from public.rooms r where r.slug = p_slug) then raise exception 'slug_taken'; end if;
      raise exception 'one_per_day';
  end;
  insert into public.room_members (room_id, user_id) values (rid, uid) on conflict do nothing;
  return p_slug;
end;
$$;
revoke all on function public.create_room(text, text) from public, anon, authenticated;
grant execute on function public.create_room(text, text) to authenticated;

-- Creator may delete their own user room. Admin may delete any room. Stories stay (room_id becomes null).
create or replace function public.delete_room(p_slug text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if public.is_admin(auth.uid()) then
    delete from public.rooms r where r.slug = p_slug;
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

-- Check by hand: select username, is_admin from public.profiles where is_admin;
