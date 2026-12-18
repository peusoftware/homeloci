-- HomeLoci: run once in the Supabase SQL editor (Project → SQL Editor → New query → Run).
-- Every row and every photo belongs to one user; row level security lets each
-- signed-in user read and write only their own.

-- Places (home, office, mom's house…). The whole place is one JSON document.
create table if not exists public.places (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.places enable row level security;

-- The Data API only reaches tables it is granted; signed-in users get this one.
grant select, insert, update, delete on public.places to authenticated;
revoke all on public.places from anon;

drop policy if exists "own places: read"   on public.places;
drop policy if exists "own places: insert" on public.places;
drop policy if exists "own places: update" on public.places;
drop policy if exists "own places: delete" on public.places;

create policy "own places: read"   on public.places for select to authenticated using (user_id = auth.uid());
create policy "own places: insert" on public.places for insert to authenticated with check (user_id = auth.uid());
create policy "own places: update" on public.places for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own places: delete" on public.places for delete to authenticated using (user_id = auth.uid());

-- Item photos: private bucket, one folder per user (<user id>/<photo id>.jpg).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "own photos: read"   on storage.objects;
drop policy if exists "own photos: insert" on storage.objects;
drop policy if exists "own photos: update" on storage.objects;
drop policy if exists "own photos: delete" on storage.objects;

create policy "own photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos: insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos: update" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
