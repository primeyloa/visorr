-- Hum Graft: voice memo on a Story. Run in the Supabase SQL editor.
alter table public.stories add column if not exists memo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memos', 'memos', false, 2097152, array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'])
on conflict (id) do nothing;

-- Owner uploads only into their own folder: <user id>/<file>
create policy "memos insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'memos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Anyone signed in can play a memo that is attached to a Story; owners can also read their own files.
create policy "memos read attached" on storage.objects for select to authenticated
  using (
    bucket_id = 'memos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.stories s where s.memo_path = storage.objects.name)
    )
  );

create policy "memos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'memos' and (storage.foldername(name))[1] = auth.uid()::text);
