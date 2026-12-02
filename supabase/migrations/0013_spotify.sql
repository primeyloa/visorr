-- Spotify linking. Safe to re-run.
-- The refresh token never reaches the browser by a table read: the table has no client grants.
-- Four functions act only on auth.uid(). Each is revoked from public, anon and authenticated first,
-- then granted to authenticated only. The app calls them with the user's own session.

create table if not exists public.spotify_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null,
  linked_at timestamptz not null default now(),
  spotify_id text,
  display_name text
);

alter table public.spotify_links enable row level security;
-- No policies on purpose: no direct client access at all.
revoke all on table public.spotify_links from public, anon, authenticated;

create or replace function public.spotify_link_save(p_refresh text, p_spotify_id text, p_name text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if p_refresh is null or length(p_refresh) = 0 or length(p_refresh) > 2000 then
    raise exception 'bad token' using errcode = '22023';
  end if;
  insert into public.spotify_links (user_id, refresh_token, spotify_id, display_name)
  values (auth.uid(), p_refresh, left(p_spotify_id, 100), left(p_name, 100))
  on conflict (user_id) do update
    set refresh_token = excluded.refresh_token,
        spotify_id = coalesce(excluded.spotify_id, public.spotify_links.spotify_id),
        display_name = coalesce(excluded.display_name, public.spotify_links.display_name);
end $$;

-- Only a boolean and a name. Safe to show in the page.
create or replace function public.spotify_link_status()
returns table (linked boolean, display_name text)
language sql stable security definer set search_path = public, pg_temp as $$
  select true, coalesce(l.display_name, 'Spotify user')
  from public.spotify_links l where l.user_id = auth.uid();
$$;

-- Server-side only in the app (the Next.js route reads it to ask Spotify for a fresh access token).
-- It returns the caller's OWN token and nobody else's.
create or replace function public.spotify_link_token()
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select l.refresh_token from public.spotify_links l where l.user_id = auth.uid();
$$;

create or replace function public.spotify_link_delete()
returns void language sql security definer set search_path = public, pg_temp as $$
  delete from public.spotify_links where user_id = auth.uid();
$$;

-- Supabase grants EXECUTE to anon and authenticated by default, so "from public" is not enough.
revoke all on function public.spotify_link_save(text, text, text) from public, anon, authenticated;
revoke all on function public.spotify_link_status() from public, anon, authenticated;
revoke all on function public.spotify_link_token() from public, anon, authenticated;
revoke all on function public.spotify_link_delete() from public, anon, authenticated;
grant execute on function public.spotify_link_save(text, text, text) to authenticated;
grant execute on function public.spotify_link_status() to authenticated;
grant execute on function public.spotify_link_token() to authenticated;
grant execute on function public.spotify_link_delete() to authenticated;

-- Checks:
--   select has_function_privilege('anon', 'public.spotify_link_token()', 'execute');          -> false (all four)
--   select has_function_privilege('authenticated', 'public.spotify_link_token()', 'execute'); -> true
--   select has_table_privilege('authenticated', 'public.spotify_links', 'select');            -> false
