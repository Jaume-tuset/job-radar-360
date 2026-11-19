-- JOB RADAR 360 — 0006: CV editable (un registro por usuario, JSON validado en la aplicación).
create table if not exists cv_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table cv_profiles enable row level security;
create policy cv_select on cv_profiles for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy cv_insert on cv_profiles for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy cv_update on cv_profiles for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid());
create policy cv_delete on cv_profiles for delete to authenticated using (user_id = auth.uid() and is_allowed());
