-- Taste Monster: optional genre per song, unique usernames, and a public read
-- function so share links and og:image crawlers (no login) can load a user's songs.
alter table public.songs add column if not exists genre text;

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username)) where username is not null;

-- Exposes only: username + song fields of that user's stories. security definer
-- bypasses RLS on purpose; the data is what Stories already show.
create or replace function public.taste_monster_songs(p_username text)
returns table (song_id text, title text, artist text, art_url text, preview_url text, genre text)
language sql stable security definer set search_path = '' as $$
  select distinct on (s.id) s.id, s.title, s.artist, s.art_url, s.preview_url, s.genre
  from public.profiles p
  join public.stories st on st.user_id = p.id
  join public.songs s on s.id = st.song_id
  where lower(p.username) = lower(p_username)
  order by s.id
  limit 100;
$$;
revoke all on function public.taste_monster_songs(text) from public;
grant execute on function public.taste_monster_songs(text) to anon, authenticated;
