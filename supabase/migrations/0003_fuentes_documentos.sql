-- JOB RADAR 360 — 0003: fuente RSS personalizada + documentos del perfil (CV, cartas, certificados).

insert into sources (id, name, kind, terms) values
  ('rss', 'Feeds RSS personalizados', 'api', 'Solo feeds RSS/Atom públicos añadidos por el usuario.')
on conflict (id) do nothing;

-- ───────────── Documentos del perfil
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('cv', 'carta', 'certificado', 'otro')),
  title text not null check (char_length(title) between 1 and 120),
  file_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  is_primary boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists documents_user_idx on documents (user_id, kind, created_at desc);
alter table documents enable row level security;
create policy docs_select on documents for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy docs_insert on documents for insert to authenticated with check (user_id = auth.uid() and is_allowed() and file_path like auth.uid()::text || '/%');
create policy docs_update on documents for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid());
create policy docs_delete on documents for delete to authenticated using (user_id = auth.uid() and is_allowed());

-- Bucket PRIVADO: los archivos solo se sirven con URL firmada de corta duración.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos', 'documentos', false, 10485760,
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.oasis.opendocument.text', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuario solo ve y toca su carpeta: documentos/<user_id>/...
create policy docs_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy docs_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy docs_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
