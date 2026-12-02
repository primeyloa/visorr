-- Settings and access: per-user settings, privacy flags, notification opt-outs, data export, content delete.
-- Run in the Supabase SQL editor after 0014. Safe to re-run. Deletes nothing when run.
-- No column is added to profiles (it has a fixed column grant list); settings live in their own table.

-- ---------- 1. user_settings: one row per user, own row only ----------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  notify_follow boolean not null default true,
  notify_reaction boolean not null default true,
  notify_comment boolean not null default true,
  notify_reply boolean not null default true,
  hide_wrapped boolean not null default false,
  hide_dna boolean not null default false,
  hide_from_monster boolean not null default false,
  suggest_personal boolean not null default true,
  suggest_spotify boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
revoke all on public.user_settings from public, anon, authenticated;
grant select, insert, update on public.user_settings to authenticated;
drop policy if exists "settings read own" on public.user_settings;
drop policy if exists "settings insert own" on public.user_settings;
drop policy if exists "settings update own" on public.user_settings;
create policy "settings read own" on public.user_settings for select to authenticated using (user_id = auth.uid());
create policy "settings insert own" on public.user_settings for insert to authenticated with check (user_id = auth.uid());
create policy "settings update own" on public.user_settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 2. notifications: a type the user turned off is never created ----------
-- Same body as 0007, plus the opt-out check. Still callable only by the triggers.
create or replace function public.notify_add(p_user uuid, p_actor uuid, p_kind text, p_story uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.user_settings;
begin
  if p_user is null or p_actor is null or p_user = p_actor then return; end if;
  select * into s from public.user_settings u where u.user_id = p_user;
  if found and not (case p_kind
      when 'follow' then s.notify_follow
      when 'reaction' then s.notify_reaction
      when 'comment' then s.notify_comment
      when 'reply' then s.notify_reply
      else true end) then
    return;
  end if;
  if p_kind in ('follow', 'reaction') and exists (
    select 1 from public.notifications n
    where n.user_id = p_user and n.actor_id = p_actor and n.kind = p_kind
      and n.story_id is not distinct from p_story
  ) then return; end if;
  insert into public.notifications (user_id, actor_id, kind, story_id) values (p_user, p_actor, p_kind, p_story);
exception when others then
  raise warning 'notify_add failed: %', sqlerrm;
end $$;
revoke all on function public.notify_add(uuid, uuid, text, uuid) from public, anon, authenticated;

-- ---------- 3. privacy: public flags for one profile ----------
-- Only these two flags, by username. hide_from_monster is never exposed.
create or replace function public.profile_prefs(p_username text)
returns table (show_wrapped boolean, show_dna boolean)
language sql stable security definer set search_path = '' as $$
  select not coalesce(s.hide_wrapped, false), not coalesce(s.hide_dna, false)
  from public.profiles p
  left join public.user_settings s on s.user_id = p.id
  where lower(p.username) = lower(p_username);
$$;
revoke all on function public.profile_prefs(text) from public, anon, authenticated;
grant execute on function public.profile_prefs(text) to anon, authenticated;

-- Same as 0007, minus people who hid themselves from Taste Monster suggestions.
create or replace function public.match_candidates(p_username text, p_limit int default 200)
returns table (username text, songs jsonb)
language sql stable security definer set search_path = '' as $$
  with lim as (select least(greatest(coalesce(p_limit, 200), 1), 200) as n),
  us as (
    select p.id, p.username, max(st.created_at) as last_at
    from public.profiles p join public.stories st on st.user_id = p.id
    where p.username is not null and lower(p.username) <> lower(coalesce(p_username, ''))
      and not coalesce((select s.hide_from_monster from public.user_settings s where s.user_id = p.id), false)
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
revoke all on function public.match_candidates(text, int) from public, anon, authenticated;
grant execute on function public.match_candidates(text, int) to anon, authenticated;

-- ---------- 4. my data as JSON (caller only) ----------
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
    'spotify_linked', exists (select 1 from public.spotify_links l where l.user_id = uid)
  );
end $$;
revoke all on function public.export_my_data() from public, anon, authenticated;
grant execute on function public.export_my_data() to authenticated;

-- ---------- 5. delete my content ----------
-- Removes what the caller made and the profile row (the username is freed). The auth user itself stays:
-- removing it needs the service key, which the app does not hold. The owner can delete the auth user in the dashboard.
-- An admin cannot use this (so the admin flag is not lost by accident).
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
  delete from public.user_settings where user_id = uid;
  delete from public.profiles where id = uid;
  return true;
end $$;
revoke all on function public.delete_my_content() from public, anon, authenticated;
grant execute on function public.delete_my_content() to authenticated;

-- Checks by hand (as anon with the publishable key, each must fail with 401/403/404):
--   rpc/export_my_data, rpc/delete_my_content, rest/v1/user_settings
-- As anon this must work: rpc/profile_prefs {"p_username":"nova"}
