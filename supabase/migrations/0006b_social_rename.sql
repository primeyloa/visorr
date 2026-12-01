-- S2 follow-up: 1 username change per 14 days (first set is free).
-- Run in the Supabase SQL editor AFTER 0006_social.sql. Safe to re-run.
alter table public.profiles add column if not exists username_changed_at timestamptz;

-- The trigger owns username_changed_at: clients cannot set it. Changing an existing username
-- inside 14 days of the last change fails with errcode P0003.
create or replace function public.profiles_username_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.username_changed_at := null;
  elsif old.username is not null and new.username is distinct from old.username then
    if old.username_changed_at is not null and old.username_changed_at > now() - interval '14 days' then
      raise exception 'You can change your username again on %', to_char((old.username_changed_at + interval '14 days') at time zone 'utc', 'DD Mon YYYY')
        using errcode = 'P0003';
    end if;
    new.username_changed_at := now();
  else
    new.username_changed_at := old.username_changed_at;
  end if;
  return new;
end $$;
drop trigger if exists profiles_username_guard_trg on public.profiles;
create trigger profiles_username_guard_trg before insert or update on public.profiles
  for each row execute function public.profiles_username_guard();
