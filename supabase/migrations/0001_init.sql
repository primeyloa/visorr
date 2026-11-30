create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  created_at timestamptz not null default now()
);

create table public.songs (
  id text primary key, -- Deezer track id
  title text not null,
  artist text not null,
  album text,
  art_url text,
  preview_url text,
  created_at timestamptz not null default now()
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  song_id text not null references public.songs(id),
  note text check (char_length(note) <= 280),
  created_at timestamptz not null default now()
);
create index stories_created_at_idx on public.stories (created_at desc);

alter table public.profiles enable row level security;
alter table public.songs enable row level security;
alter table public.stories enable row level security;

create policy "profiles readable" on public.profiles for select to authenticated using (true);
create policy "profile insert own" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "profile update own" on public.profiles for update to authenticated using (auth.uid() = id);

create policy "songs readable" on public.songs for select to authenticated using (true);
create policy "songs insert" on public.songs for insert to authenticated with check (true);

create policy "stories readable" on public.stories for select to authenticated using (true);
create policy "stories insert own" on public.stories for insert to authenticated with check (auth.uid() = user_id);
create policy "stories delete own" on public.stories for delete to authenticated using (auth.uid() = user_id);

-- create a profile row for each new user
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
