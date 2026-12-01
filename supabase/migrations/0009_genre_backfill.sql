-- Genre backfill. Idempotent: safe to run again.
-- 1) One spelling per genre family (keep in sync with src/lib/genre-lab/canon.ts).
-- 2) fill_song_genre(): lets a signed-in post fill a genre that is still null. It never overwrites.
-- Nothing is deleted. Only songs.genre values in the four families below are rewritten.

update public.songs set genre = 'Rap'
  where lower(btrim(genre)) in ('rap/hip hop', 'hip hop', 'hip-hop', 'hiphop') and genre <> 'Rap';
update public.songs set genre = 'R&B'
  where lower(btrim(genre)) in ('rnb', 'r&b/soul', 'soul & r&b') and genre <> 'R&B';
update public.songs set genre = 'Electro'
  where lower(btrim(genre)) in ('electronic', 'electronica') and genre <> 'Electro';
update public.songs set genre = 'Afrobeats'
  where lower(btrim(genre)) in ('afrobeat', 'afro beats') and genre <> 'Afrobeats';

create or replace function public.fill_song_genre(p_song_id text, p_genre text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.songs
     set genre = left(btrim(p_genre), 60)
   where id = p_song_id
     and (genre is null or btrim(genre) = '')
     and auth.uid() is not null
     and p_genre is not null
     and btrim(p_genre) <> '';
$$;

revoke all on function public.fill_song_genre(text, text) from public;
revoke all on function public.fill_song_genre(text, text) from anon;
revoke all on function public.fill_song_genre(text, text) from authenticated;
-- Signed-in users only (the post route). anon stays revoked.
grant execute on function public.fill_song_genre(text, text) to authenticated;
