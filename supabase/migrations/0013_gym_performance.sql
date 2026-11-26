-- JOB RADAR 360 — 0013: Gym Performance (biblioteca, rutinas, sesiones, récords, medidas, fotos).
-- Principios:
--  * Los ejercicios de catálogo (user_id null) son de solo lectura para todos; los personalizados son solo del dueño.
--  * Las sesiones y series guardan un SNAPSHOT (nombre, músculo, objetivos) para que editar una rutina no altere el pasado.
--  * Borrar un ejercicio del catálogo no borra el historial: la referencia pasa a null y queda el nombre guardado.

-- ============ Biblioteca ============
create table if not exists exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,        -- null = catálogo base
  name text not null check (char_length(name) between 1 and 120),
  primary_muscle text not null check (primary_muscle in ('pecho','espalda','hombros','biceps','triceps','cuadriceps','isquiotibiales','gluteos','gemelos','abdominales','antebrazos','cardio')),
  secondary_muscles text[] not null default '{}',
  equipment text not null check (equipment in ('mancuernas','barra','maquina','polea','peso_corporal','bandas','kettlebell','otro')),
  instructions text check (char_length(instructions) <= 3000),
  technical_notes text check (char_length(technical_notes) <= 1000),
  video_url text check (char_length(video_url) <= 300),
  default_rest_seconds smallint check (default_rest_seconds between 0 and 1800),
  default_rep_min smallint check (default_rep_min between 1 and 999),
  default_rep_max smallint check (default_rep_max between 1 and 999),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists exercises_user_name_uq on exercises (user_id, lower(name)) where user_id is not null;
create index if not exists exercises_muscle_idx on exercises (primary_muscle);

create table if not exists exercise_favorites (
  user_id uuid not null references auth.users on delete cascade,
  exercise_id uuid not null references exercises on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

-- ============ Rutinas (plantillas y versiones) ============
create table if not exists routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 1000),
  version_of uuid references routines on delete set null,      -- versión creada a partir de otra
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists routines_user_idx on routines (user_id);

create table if not exists routine_days (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references routines on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  position smallint not null check (position between 1 and 30),
  name text not null check (char_length(name) between 1 and 80),
  unique (routine_id, position)
);

create table if not exists routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_day_id uuid not null references routine_days on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  exercise_id uuid references exercises on delete set null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 120),
  primary_muscle text not null,
  position smallint not null check (position between 1 and 100),
  target_sets smallint not null default 3 check (target_sets between 1 and 20),
  target_reps_min smallint not null default 8 check (target_reps_min between 1 and 999),
  target_reps_max smallint not null default 12 check (target_reps_max between 1 and 999),
  target_weight_kg numeric(7, 2) check (target_weight_kg >= 0),
  target_rir smallint check (target_rir between 0 and 10),
  rest_seconds smallint not null default 120 check (rest_seconds between 0 and 1800),
  notes text check (char_length(notes) <= 500),
  check (target_reps_min <= target_reps_max),
  unique (routine_day_id, position)
);

-- ============ Sesiones (historial inmutable) ============
create table if not exists workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  routine_id uuid references routines on delete set null,
  routine_day_id uuid references routine_days on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  status text not null default 'in_progress' check (status in ('in_progress','completed','discarded')),
  scheduled_for date,
  started_at timestamptz not null default now(),
  paused_at timestamptz,                                       -- null = en marcha
  paused_seconds integer not null default 0 check (paused_seconds >= 0),
  ended_at timestamptz,
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_idx on workout_sessions (user_id, started_at desc);
create index if not exists sessions_status_idx on workout_sessions (user_id, status);

create table if not exists workout_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references workout_sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  exercise_id uuid references exercises on delete set null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 120),
  primary_muscle text not null,
  position smallint not null check (position between 1 and 100),
  rest_seconds smallint not null default 120 check (rest_seconds between 0 and 1800),
  target_sets smallint check (target_sets between 1 and 20),
  target_reps_min smallint check (target_reps_min between 1 and 999),
  target_reps_max smallint check (target_reps_max between 1 and 999),
  target_weight_kg numeric(7, 2) check (target_weight_kg >= 0),
  target_rir smallint check (target_rir between 0 and 10),
  notes text check (char_length(notes) <= 500),
  unique (session_id, position)
);
create index if not exists workout_exercises_session_idx on workout_exercises (session_id);

create table if not exists workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_exercise_id uuid not null references workout_exercises on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  position smallint not null check (position between 1 and 100),
  weight_kg numeric(7, 2) check (weight_kg >= 0 and weight_kg <= 1000),
  reps smallint check (reps between 0 and 999),
  rir smallint check (rir between 0 and 10),
  completed boolean not null default false,
  completed_at timestamptz,
  unique (workout_exercise_id, position)
);
create index if not exists workout_sets_exercise_idx on workout_sets (workout_exercise_id);

-- ============ Récords personales ============
create table if not exists personal_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  exercise_id uuid references exercises on delete set null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 120),
  kind text not null check (kind in ('max_weight','max_reps','e1rm','set_volume')),
  value numeric(10, 2) not null check (value >= 0),
  reps smallint,
  weight_kg numeric(7, 2),
  session_id uuid references workout_sessions on delete set null,
  achieved_on date not null,
  created_at timestamptz not null default now()
);
create index if not exists records_user_idx on personal_records (user_id, exercise_name, kind);

-- ============ Evolución física ============
create table if not exists body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  measured_on date not null,
  weight_kg numeric(5, 2) check (weight_kg between 20 and 400),
  height_cm numeric(5, 1) check (height_cm between 80 and 250),
  waist_cm numeric(5, 1) check (waist_cm between 30 and 250),
  chest_cm numeric(5, 1) check (chest_cm between 30 and 250),
  hip_cm numeric(5, 1) check (hip_cm between 30 and 250),
  arm_cm numeric(5, 1) check (arm_cm between 10 and 100),
  thigh_cm numeric(5, 1) check (thigh_cm between 20 and 150),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists measurements_user_idx on body_measurements (user_id, measured_on desc);

create table if not exists progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  measurement_id uuid references body_measurements on delete set null,
  taken_on date not null,
  storage_path text not null check (char_length(storage_path) <= 300),
  created_at timestamptz not null default now()
);

create table if not exists training_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  session_id uuid references workout_sessions on delete set null,
  exercise_id uuid references exercises on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- ============ Seguridad (RLS) ============
alter table exercises enable row level security;
alter table exercise_favorites enable row level security;
alter table routines enable row level security;
alter table routine_days enable row level security;
alter table routine_exercises enable row level security;
alter table workout_sessions enable row level security;
alter table workout_exercises enable row level security;
alter table workout_sets enable row level security;
alter table personal_records enable row level security;
alter table body_measurements enable row level security;
alter table progress_photos enable row level security;
alter table training_notes enable row level security;

-- Catálogo: lectura para todos los usuarios permitidos; escritura solo de los propios personalizados.
create policy exercises_select on exercises for select to authenticated using (is_allowed() and (user_id is null or user_id = auth.uid()));
create policy exercises_insert on exercises for insert to authenticated with check (is_allowed() and user_id = auth.uid());
create policy exercises_update on exercises for update to authenticated using (is_allowed() and user_id = auth.uid()) with check (is_allowed() and user_id = auth.uid());
create policy exercises_delete on exercises for delete to authenticated using (is_allowed() and user_id = auth.uid());

-- Resto de tablas: solo el dueño, siempre con is_allowed().
do $$
declare t text;
begin
  foreach t in array array['exercise_favorites','routines','routine_days','routine_exercises','workout_sessions','workout_exercises','workout_sets','personal_records','body_measurements','progress_photos','training_notes']
  loop
    execute format('create policy %I_select on %I for select to authenticated using (user_id = auth.uid() and is_allowed())', t, t);
    execute format('create policy %I_insert on %I for insert to authenticated with check (user_id = auth.uid() and is_allowed())', t, t);
    execute format('create policy %I_update on %I for update to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid() and is_allowed())', t, t);
    execute format('create policy %I_delete on %I for delete to authenticated using (user_id = auth.uid() and is_allowed())', t, t);
  end loop;
end $$;

-- Fotos de progreso: bucket privado, cada usuario solo en su carpeta.
insert into storage.buckets (id, name, public, file_size_limit)
values ('progreso', 'progreso', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

create policy progreso_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'progreso' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy progreso_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'progreso' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());
create policy progreso_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'progreso' and (storage.foldername(name))[1] = auth.uid()::text and public.is_allowed());

-- ============ Catálogo base ============
-- Se insertan en la migración para que existan sin depender de la app. Son datos de referencia del ejercicio, no datos personales.
insert into exercises (user_id, name, primary_muscle, secondary_muscles, equipment, default_rep_min, default_rep_max, default_rest_seconds, instructions, technical_notes) values
 (null, 'Sentadilla con barra', 'cuadriceps', '{gluteos,isquiotibiales,abdominales}', 'barra', 5, 8, 180, 'Barra sobre trapecios, pies a la anchura de hombros, desciende controlando hasta paralelo o más abajo y sube empujando el suelo.', 'Mantén la columna neutra y las rodillas alineadas con los pies.'),
 (null, 'Peso muerto convencional', 'isquiotibiales', '{espalda,gluteos,antebrazos}', 'barra', 3, 6, 180, 'Barra pegada a las espinillas, espalda neutra, empuja el suelo y extiende cadera y rodillas a la vez.', 'No redondees la zona lumbar; la barra recorre el camino más corto.'),
 (null, 'Press de banca', 'pecho', '{triceps,hombros}', 'barra', 5, 8, 150, 'Tumbado, escápulas retraídas, baja la barra al pecho bajo y empuja hasta extender los codos.', 'Pies firmes en el suelo; codos a unos 45-60 grados del cuerpo.'),
 (null, 'Press inclinado con mancuernas', 'pecho', '{hombros,triceps}', 'mancuernas', 8, 12, 120, 'Banco inclinado 30-45 grados, baja las mancuernas a la altura del pecho y empuja arriba.', 'Controla la bajada; no dejes que las mancuernas caigan.'),
 (null, 'Dominadas', 'espalda', '{biceps,antebrazos}', 'peso_corporal', 5, 10, 150, 'Agarre prono algo más ancho que los hombros, sube hasta que la barbilla supere la barra y baja controlado.', 'Si no llegas a repeticiones completas, usa banda o máquina asistida.'),
 (null, 'Remo con barra', 'espalda', '{biceps,isquiotibiales}', 'barra', 6, 10, 120, 'Torso inclinado, espalda neutra, tira de la barra hacia el abdomen y baja sin perder la postura.', 'No balancees el tronco para mover más peso.'),
 (null, 'Jalón al pecho en polea', 'espalda', '{biceps}', 'polea', 8, 12, 90, 'Sentado con muslos fijados, tira de la barra hacia la parte alta del pecho con codos hacia abajo.', 'Mantén el pecho alto durante todo el recorrido.'),
 (null, 'Press militar con mancuernas', 'hombros', '{triceps}', 'mancuernas', 6, 10, 120, 'De pie o sentado, empuja las mancuernas por encima de la cabeza sin arquear la zona lumbar.', 'Abdomen activo; no empujes con la cintura.'),
 (null, 'Elevaciones laterales', 'hombros', '{}', 'mancuernas', 12, 15, 60, 'Brazos casi rectos, eleva hasta la altura de los hombros con control.', 'Peso moderado: el balanceo resta tensión al deltoides.'),
 (null, 'Curl de bíceps con mancuernas', 'biceps', '{antebrazos}', 'mancuernas', 8, 12, 90, 'Codos pegados al tronco, flexiona sin balancear y baja despacio.', 'Supinación completa arriba.'),
 (null, 'Fondos en paralelas', 'triceps', '{pecho,hombros}', 'peso_corporal', 6, 12, 120, 'Torso algo inclinado, baja hasta que los codos formen unos 90 grados y sube.', 'Si molestan los hombros, reduce la amplitud.'),
 (null, 'Extensión de tríceps en polea', 'triceps', '{}', 'polea', 10, 15, 60, 'Codos fijos junto al cuerpo, extiende hasta bloquear sin mover los hombros.', ''),
 (null, 'Prensa de piernas', 'cuadriceps', '{gluteos,isquiotibiales}', 'maquina', 8, 12, 120, 'Pies a la anchura de hombros, baja hasta unos 90 grados de rodilla sin levantar la pelvis.', 'Nunca bloquees las rodillas arriba con carga.'),
 (null, 'Zancadas con mancuernas', 'gluteos', '{cuadriceps,isquiotibiales}', 'mancuernas', 8, 12, 90, 'Paso largo, desciende hasta que la rodilla trasera casi toque el suelo y vuelve a empezar.', 'Mantén el tronco erguido.'),
 (null, 'Hip thrust con barra', 'gluteos', '{isquiotibiales}', 'barra', 8, 12, 120, 'Espalda apoyada en un banco, barra sobre la pelvis, empuja con los talones y aprieta glúteos arriba.', 'Barbilla ligeramente metida; no hiperextiendas la zona lumbar.'),
 (null, 'Curl femoral tumbado', 'isquiotibiales', '{}', 'maquina', 10, 15, 90, 'Tumbado boca abajo, flexiona las rodillas llevando el talón hacia el glúteo.', ''),
 (null, 'Elevación de gemelos de pie', 'gemelos', '{}', 'maquina', 10, 20, 60, 'Sube sobre la punta de los pies con pausa arriba y baja hasta estirar bien.', 'Usa rango completo.'),
 (null, 'Plancha', 'abdominales', '{}', 'peso_corporal', 30, 60, 60, 'Apoyo en antebrazos y puntas, cuerpo alineado y abdomen activo.', 'Tiempo en segundos, no repeticiones.'),
 (null, 'Curl de muñeca con barra', 'antebrazos', '{}', 'barra', 12, 20, 60, 'Antebrazos apoyados en los muslos, flexiona solo la muñeca.', ''),
 (null, 'Cinta de correr en intervalos', 'cardio', '{cuadriceps,gemelos}', 'maquina', 1, 999, 60, 'Alterna periodos rápidos y suaves. Anota la duración en minutos en las repeticiones.', '')
on conflict do nothing;
