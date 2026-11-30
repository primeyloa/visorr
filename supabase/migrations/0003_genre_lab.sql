-- Genre Lab: public read functions (no login) so /genre pages and share links work.
-- security definer bypasses RLS on purpose; they return only song fields and counts.
create or replace function public.genre_counts()
returns table (genre text, song_count bigint)
language sql stable security definer set search_path = '' as $$
  select s.genre, count(*) as song_count
  from public.songs s
  where s.genre is not null and btrim(s.genre) <> ''
    and exists (select 1 from public.stories st where st.song_id = s.id)
  group by s.genre
  order by song_count desc, s.genre
  limit 100;
$$;
revoke all on function public.genre_counts() from public;
grant execute on function public.genre_counts() to anon, authenticated;

-- Top songs of a genre (case-insensitive): most Stories first, ties newest first.
create or replace function public.genre_top_songs(p_genre text, p_limit int default 50)
returns table (song_id text, title text, artist text, art_url text, preview_url text, genre text, story_count bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.title, s.artist, s.art_url, s.preview_url, s.genre, count(st.id) as story_count
  from public.songs s
  join public.stories st on st.song_id = s.id
  where lower(s.genre) = lower(p_genre)
  group by s.id
  order by story_count desc, max(st.created_at) desc, s.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.genre_top_songs(text, int) from public;
grant execute on function public.genre_top_songs(text, int) to anon, authenticated;
