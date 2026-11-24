-- JOB RADAR 360 — 0011: nevera y compra (productos, cantidades, caducidades, fotos).
insert into storage.buckets (id, name, public, file_size_limit)
values ('nevera', 'nevera', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

create table if not exists pantry_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  is_fixed boolean not null default false,
  quantity numeric(10, 2) not null default 0 check (quantity >= 0),
  unit text not null default 'ud',
  min_qty numeric(10, 2) not null default 1 check (min_qty >= 0),
  expires_on date,
  price numeric(10, 2) check (price >= 0),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pantry_user_idx on pantry_items (user_id, is_fixed, name);
alter table pantry_items enable row level security;
create policy pantry_select on pantry_items for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy pantry_insert on pantry_items for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy pantry_update on pantry_items for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid());
create policy pantry_delete on pantry_items for delete to authenticated using (user_id = auth.uid() and is_allowed());

create policy nevera_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'nevera' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy nevera_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'nevera' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy nevera_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'nevera' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
