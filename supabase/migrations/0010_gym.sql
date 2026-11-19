-- JOB RADAR 360 — 0010: registro de entrenamientos del gimnasio.
create table if not exists gym_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  logged_on date not null default current_date,
  exercise text not null check (char_length(exercise) between 1 and 120),
  sets smallint check (sets between 1 and 99),
  reps smallint check (reps between 1 and 999),
  weight_kg numeric(6, 2) check (weight_kg >= 0),
  notes text check (char_length(notes) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists gym_logs_user_idx on gym_logs (user_id, logged_on desc);
alter table gym_logs enable row level security;
create policy gym_select on gym_logs for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy gym_insert on gym_logs for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy gym_delete on gym_logs for delete to authenticated using (user_id = auth.uid() and is_allowed());
