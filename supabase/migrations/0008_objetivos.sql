-- JOB RADAR 360 — 0008: objetivos personales y su ruta por pasos.
create table if not exists goals (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  area text not null default 'otro',
  target text,
  deadline date,
  why text check (char_length(why) <= 500),
  status text not null default 'activo' check (status in ('activo', 'completado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists goal_steps (
  id bigint generated always as identity primary key,
  goal_id bigint not null references goals on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  position smallint not null,
  title text not null check (char_length(title) <= 160),
  explanation text check (char_length(explanation) <= 800),
  done boolean not null default false,
  done_at timestamptz
);
create index if not exists goal_steps_goal_idx on goal_steps (goal_id, position);
alter table goals enable row level security;
alter table goal_steps enable row level security;
create policy goals_select on goals for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy goals_insert on goals for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy goals_update on goals for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid());
create policy goals_delete on goals for delete to authenticated using (user_id = auth.uid() and is_allowed());
create policy steps_select on goal_steps for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy steps_insert on goal_steps for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy steps_update on goal_steps for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid());
create policy steps_delete on goal_steps for delete to authenticated using (user_id = auth.uid() and is_allowed());
