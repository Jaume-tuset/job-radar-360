-- JOB RADAR 360 — 0015: enlace con la cuenta de YouTube (solo permiso de lectura de suscripciones).
-- El token de actualización se guarda cifrado (AES-256-GCM) con una clave que vive solo en las variables de entorno.
create table if not exists youtube_links (
  user_id uuid primary key references auth.users on delete cascade,
  refresh_token_enc text not null check (char_length(refresh_token_enc) <= 1000),
  linked_at timestamptz not null default now()
);

alter table youtube_links enable row level security;
create policy youtube_links_select on youtube_links for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy youtube_links_insert on youtube_links for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy youtube_links_update on youtube_links for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid() and is_allowed());
create policy youtube_links_delete on youtube_links for delete to authenticated using (user_id = auth.uid() and is_allowed());
