-- Demo data for Taste Monster. Fake users, real public Deezer track ids. Safe to re-run.
-- Run in the Supabase SQL editor after 0001 and 0002. Try /monster/nova/kito and /monster/nova/mira.
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nova@demo.visorr.invalid', now(), now()),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kito@demo.visorr.invalid', now(), now()),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mira@demo.visorr.invalid', now(), now())
on conflict (id) do nothing;

-- the on-signup trigger creates the profile rows; name them
insert into public.profiles (id, username) values ('00000000-0000-4000-8000-0000000000a1', 'nova') on conflict (id) do update set username = excluded.username;
insert into public.profiles (id, username) values ('00000000-0000-4000-8000-0000000000a2', 'kito') on conflict (id) do update set username = excluded.username;
insert into public.profiles (id, username) values ('00000000-0000-4000-8000-0000000000a3', 'mira') on conflict (id) do update set username = excluded.username;

insert into public.songs (id, title, artist, album, art_url, genre) values
  ('1747343357', 'Last Last', 'Burna Boy', 'Last Last', 'https://cdn-images.dzcdn.net/images/cover/d7aadfaf522b5afa3e3cfc9500bec914/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('1102672222', 'Essence (feat. Tems)', 'Wizkid', 'Made In Lagos', 'https://cdn-images.dzcdn.net/images/cover/ee712ec0084d50159ae6564de833ce12/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('1873297197', 'Calm Down', 'Rema', 'Calm Down', 'https://cdn-images.dzcdn.net/images/cover/07d4291391724a969f243406cc92be66/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('3553677361', 'Sprinter', 'Dave', 'Split Decision', 'https://cdn-images.dzcdn.net/images/cover/d8cd79f825f1a87ec86443c934556df7/250x250-000000-80-0-0.jpg', 'Drill'),
  ('1083700452', 'Free Mind', 'Tems', 'For Broken Ears', 'https://cdn-images.dzcdn.net/images/cover/53e9db9663c87b34723c17bcf9c2a8e8/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('1881003417', 'Rush', 'Ayra Starr', 'Rush', 'https://cdn-images.dzcdn.net/images/cover/a73bed954d61b52564118ac926925d76/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('829018642', 'Vossi Bop', 'Stormzy', 'Heavy Is The Head', 'https://cdn-images.dzcdn.net/images/cover/0a54050a9f976757a64095e18885b099/250x250-000000-80-0-0.jpg', 'Drill'),
  ('124603270', 'One Dance', 'Drake', 'Views', 'https://cdn-images.dzcdn.net/images/cover/56bdb7a86a27fadb96332c0c8f1b8e81/250x250-000000-80-0-0.jpg', 'Pop'),
  ('350171311', 'HUMBLE.', 'Kendrick Lamar', 'DAMN.', 'https://cdn-images.dzcdn.net/images/cover/7ce6b8452fae425557067db6e6a1cad5/250x250-000000-80-0-0.jpg', 'Rap'),
  ('2381294455', 'Water', 'Tyla', 'Water', 'https://cdn-images.dzcdn.net/images/cover/b246276eba02e22c9e08605924395480/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('1592733101', 'Peru', 'Fireboy DML', 'Peru', 'https://cdn-images.dzcdn.net/images/cover/8aad871a69151cfd7c45139cb7215831/250x250-000000-80-0-0.jpg', 'Afrobeats'),
  ('728316192', 'Both', 'Headie One', 'Both', 'https://cdn-images.dzcdn.net/images/cover/af8e8cd86797809656e36a049034bed9/250x250-000000-80-0-0.jpg', 'Drill'),
  ('66609426', 'Get Lucky', 'Daft Punk', 'Get Lucky (Radio Edit - feat. Pharrell Williams and Nile Rodgers)', 'https://cdn-images.dzcdn.net/images/cover/bc49adb87758e0c8c4e508a9c5cce85d/250x250-000000-80-0-0.jpg', 'Electro'),
  ('908604612', 'Blinding Lights', 'The Weeknd', 'After Hours', 'https://cdn-images.dzcdn.net/images/cover/fd00ebd6d30d7253f813dba3bb1c66a9/250x250-000000-80-0-0.jpg', 'Pop'),
  ('1124841682', 'Levitating', 'Dua Lipa', 'Future Nostalgia', 'https://cdn-images.dzcdn.net/images/cover/f8364f090ba04f1b19b381ec0390f3e4/250x250-000000-80-0-0.jpg', 'Pop'),
  ('2421104195', 'City Boys', 'Burna Boy', 'I Told Them...', 'https://cdn-images.dzcdn.net/images/cover/7ae4bf51fbd05fbd49ac589759d0814d/250x250-000000-80-0-0.jpg', 'Afrobeats')
on conflict (id) do update set genre = excluded.genre;

delete from public.stories where user_id in ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a3');
insert into public.stories (user_id, song_id, note) values
  ('00000000-0000-4000-8000-0000000000a1', '1747343357', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '1102672222', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '1873297197', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '1083700452', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '1881003417', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '2381294455', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '1592733101', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '2421104195', 'demo'),
  ('00000000-0000-4000-8000-0000000000a1', '3553677361', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '3553677361', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '728316192', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '829018642', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '350171311', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '124603270', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '1747343357', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '2421104195', 'demo'),
  ('00000000-0000-4000-8000-0000000000a2', '1873297197', 'demo'),
  ('00000000-0000-4000-8000-0000000000a3', '66609426', 'demo'),
  ('00000000-0000-4000-8000-0000000000a3', '908604612', 'demo'),
  ('00000000-0000-4000-8000-0000000000a3', '1124841682', 'demo'),
  ('00000000-0000-4000-8000-0000000000a3', '124603270', 'demo'),
  ('00000000-0000-4000-8000-0000000000a3', '2381294455', 'demo');
