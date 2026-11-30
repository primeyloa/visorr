-- Extra demo data for Genre Lab. Fake users only. Run after seed_taste_monster.sql. Safe to re-run.
-- Adds artists that appear in two genres (Drake: Pop+Rap, Stormzy: Drill+Afrobeats) so hybrids have overlap.
insert into public.songs (id, title, artist, album, art_url, genre) values
  ('533609232', 'God''s Plan', 'Drake', 'Scorpion', 'https://cdn-images.dzcdn.net/images/cover/b69d3bcbd130ad4cc9259de543889e30/250x250-000000-80-0-0.jpg', 'Rap'),
  ('812034302', 'Own It (feat. Ed Sheeran & Burna Boy)', 'Stormzy', 'Own It (feat. Ed Sheeran & Burna Boy)', 'https://cdn-images.dzcdn.net/images/cover/0a54050a9f976757a64095e18885b099/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('3553155311', 'Location', 'Dave', 'PSYCHODRAMA', 'https://cdn-images.dzcdn.net/images/cover/ad058398e5f4643b846532fe27cfd2f1/250x250-000000-80-0-0.jpg', 'Drill'),
  ('2783963122', 'Not Like Us', 'Kendrick Lamar', 'Not Like Us', 'https://cdn-images.dzcdn.net/images/cover/84345d29bc2ed8e713112425f8417e97/250x250-000000-80-0-0.jpg', 'Rap')
on conflict (id) do update set genre = excluded.genre;

delete from public.stories where note = 'demo-genre' and user_id in ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a3');
insert into public.stories (user_id, song_id, note) values
  ('00000000-0000-4000-8000-0000000000a1', '812034302', 'demo-genre'),
  ('00000000-0000-4000-8000-0000000000a2', '812034302', 'demo-genre'),
  ('00000000-0000-4000-8000-0000000000a2', '533609232', 'demo-genre'),
  ('00000000-0000-4000-8000-0000000000a3', '533609232', 'demo-genre'),
  ('00000000-0000-4000-8000-0000000000a2', '3553155311', 'demo-genre'),
  ('00000000-0000-4000-8000-0000000000a1', '2783963122', 'demo-genre'),
  ('00000000-0000-4000-8000-0000000000a3', '2783963122', 'demo-genre');

-- Optional backfill for songs posted before Genre Lab (genre is null). Needs a genre per id, e.g.:
-- update public.songs set genre = 'Pop' where id = '<deezer track id>' and genre is null;
