-- JOB RADAR 360 — 0014: planificación del entrenamiento (días de rutina asignados a fechas).
-- Una sesión planificada es una intención: cuando se empieza, se enlaza con la sesión real (session_id).
-- Así el cumplimiento se calcula con datos reales y no se pierde si se reprograma o se borra la rutina.

create table if not exists planned_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  routine_day_id uuid references routine_days on delete set null,
  label text not null check (char_length(label) between 1 and 160),   -- nombre del día en el momento de planificar
  planned_on date not null,
  status text not null default 'pending' check (status in ('pending','skipped')),
  session_id uuid references workout_sessions on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists planned_user_date_idx on planned_sessions (user_id, planned_on);

alter table planned_sessions enable row level security;
create policy planned_select on planned_sessions for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy planned_insert on planned_sessions for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy planned_update on planned_sessions for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid() and is_allowed());
create policy planned_delete on planned_sessions for delete to authenticated using (user_id = auth.uid() and is_allowed());
