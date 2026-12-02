-- Share my Spotify taste: an opt-in public snapshot (top artists, tracks, genres). Never history, email, Spotify id or tokens.
-- Run in the Supabase SQL editor after 0016. Safe to re-run. Deletes nothing when run.
-- "Switch on" = a snapshot row exists. Turning it off, or unlinking Spotify, deletes the row.

-- ---------- 1. the table: own row only, no public select ----------
create table if not exists public.shared_taste_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.shared_taste_snapshots enable row level security;
revoke all on public.shared_taste_snapshots from public, anon, authenticated;
grant select, delete on public.shared_taste_snapshots to authenticated; -- writes go through shared_taste_save only
drop policy if exists "taste read own" on public.shared_taste_snapshots;
drop policy if exists "taste delete own" on public.shared_taste_snapshots;
create policy "taste read own" on public.shared_taste_snapshots for select to authenticated using (user_id = auth.uid());
create policy "taste delete own" on public.shared_taste_snapshots for delete to authenticated using (user_id = auth.uid());

-- ---------- 2. save and delete: the caller's own row (auth.uid()), signed in only ----------
-- Needs a Spotify link. Small objects only; the app caps 10 artists, 10 tracks, 8 genres.
create or replace function public.shared_taste_save(p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if jsonb_typeof(p_data) is distinct from 'object'
     or octet_length(p_data::text) > 20000
     or jsonb_typeof(p_data -> 'artists') is distinct from 'array'
     or jsonb_typeof(p_data -> 'tracks') is distinct from 'array'
     or jsonb_typeof(p_data -> 'genres') is distinct from 'array'
     or jsonb_array_length(p_data -> 'artists') > 10
     or jsonb_array_length(p_data -> 'tracks') > 10
     or jsonb_array_length(p_data -> 'genres') > 8 then
    raise exception 'bad_snapshot';
  end if;
  if not exists (select 1 from public.spotify_links l where l.user_id = uid) then raise exception 'not_linked'; end if;
  insert into public.shared_taste_snapshots (user_id, data, updated_at) values (uid, p_data, now())
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.shared_taste_delete()
returns void language sql security definer set search_path = '' as $$
  delete from public.shared_taste_snapshots where user_id = auth.uid();
$$;

-- ---------- 3. the only public read: by username, only when shared and not hidden ----------
-- Returns no user id. hide_from_monster (Settings > Privacy) also hides the shared taste.
create or replace function public.shared_taste(p_username text)
returns table (data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.data, t.updated_at
  from public.profiles p
  join public.shared_taste_snapshots t on t.user_id = p.id
  left join public.user_settings s on s.user_id = p.id
  where lower(p.username) = lower(p_username)
    and not coalesce(s.hide_from_monster, false);
$$;

-- ---------- 4. unlinking Spotify removes the snapshot ----------
-- Same as 0013, plus the snapshot delete.
create or replace function public.spotify_link_delete()
returns void language sql security definer set search_path = public, pg_temp as $$
  delete from public.shared_taste_snapshots where user_id = auth.uid();
  delete from public.spotify_links where user_id = auth.uid();
$$;

-- ---------- 5. grants ----------
revoke all on function public.shared_taste_save(jsonb) from public, anon, authenticated;
revoke all on function public.shared_taste_delete() from public, anon, authenticated;
revoke all on function public.shared_taste(text) from public, anon, authenticated;
revoke all on function public.spotify_link_delete() from public, anon, authenticated;
grant execute on function public.shared_taste_save(jsonb) to authenticated;
grant execute on function public.shared_taste_delete() to authenticated;
grant execute on function public.shared_taste(text) to anon, authenticated; -- opt-in public
grant execute on function public.spotify_link_delete() to authenticated;

-- ---------- 6. export and delete know about the snapshot ----------
-- Same signatures and bodies as 0016, plus shared_taste. The admin refusal stays.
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
                                from public.search_history h where h.user_id = uid), '[]'),
    'shared_taste', (select jsonb_build_object('data', t.data, 'updated_at', t.updated_at)
                     from public.shared_taste_snapshots t where t.user_id = uid)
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
  delete from public.shared_taste_snapshots where user_id = uid;
  delete from public.spotify_links where user_id = uid;
  delete from public.search_history where user_id = uid;
  delete from public.user_settings where user_id = uid;
  delete from public.profiles where id = uid;
  return true;
end $$;
revoke all on function public.delete_my_content() from public, anon, authenticated;
grant execute on function public.delete_my_content() to authenticated;

-- Checks by hand (publishable key, signed out):
--   rpc/shared_taste {"p_username":"nova"}  -> 200, [] until someone shares
--   rpc/shared_taste_save, rpc/shared_taste_delete, rest/v1/shared_taste_snapshots -> 401/403
