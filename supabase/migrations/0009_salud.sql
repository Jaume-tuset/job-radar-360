-- JOB RADAR 360 — 0009: archivos de salud (analíticas, revisiones, lesiones, imágenes). Bucket privado.
insert into storage.buckets (id, name, public, file_size_limit)
values ('salud', 'salud', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

create table if not exists health_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('analitica', 'revision', 'lesion', 'imagen', 'otro')),
  title text not null check (char_length(title) between 1 and 160),
  event_date date,
  file_path text not null unique,
  file_name text not null,
  mime_type text,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 20971520),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);
alter table health_records enable row level security;
create policy health_select on health_records for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy health_insert on health_records for insert to authenticated with check (user_id = auth.uid() and is_allowed() and file_path like auth.uid()::text || '/%');
create policy health_delete on health_records for delete to authenticated using (user_id = auth.uid() and is_allowed());

create policy health_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'salud' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy health_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'salud' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy health_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'salud' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
