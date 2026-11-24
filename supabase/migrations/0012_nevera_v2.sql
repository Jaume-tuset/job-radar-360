-- JOB RADAR 360 — 0012: nevera v2 (datos de producto, fotos originales y recortes, historial, cuota de IA atómica).
-- Solo para el propietario: RLS con user_id = auth.uid() y is_allowed().

-- 1) Campos nuevos en pantry_items (los datos existentes se conservan).
alter table pantry_items
  add column if not exists brand text check (char_length(brand) <= 80),
  add column if not exists category text not null default 'otros' check (category in (
    'lacteos', 'carne', 'pescado', 'fruta', 'verdura', 'pan_cereales', 'bebidas',
    'conservas', 'congelados', 'condimentos', 'dulces', 'higiene_limpieza', 'otros')),
  add column if not exists estimated_content text check (char_length(estimated_content) <= 80),
  add column if not exists date_type text check (date_type in ('caducidad', 'consumo_preferente')),
  add column if not exists date_confidence numeric(3, 2) check (date_confidence between 0 and 1),
  add column if not exists identification_confidence numeric(3, 2) check (identification_confidence between 0 and 1),
  add column if not exists needs_confirmation boolean not null default false,
  add column if not exists storage_location text not null default 'nevera' check (storage_location in ('nevera', 'congelador', 'despensa')),
  add column if not exists storage_info text check (char_length(storage_info) <= 160),
  add column if not exists opened_at date,
  add column if not exists scan_id uuid;

-- Las fechas que ya existen eran de caducidad; se marcan así antes de exigir el tipo.
update pantry_items set date_type = 'caducidad' where expires_on is not null and date_type is null;
alter table pantry_items add constraint pantry_date_type_required check (expires_on is null or date_type is not null);
create index if not exists pantry_user_category_idx on pantry_items (user_id, category);
create index if not exists pantry_user_expiry_idx on pantry_items (user_id, expires_on);

-- 2) Historial de análisis de fotos.
create table scan_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  photo_hash text not null check (char_length(photo_hash) = 64),
  scan_status text not null default 'pending' check (scan_status in ('pending', 'done', 'error', 'limit')),
  model_used text,
  detected_count integer not null default 0 check (detected_count >= 0),
  error text check (char_length(error) <= 300),
  created_at timestamptz not null default now()
);
create index scan_history_user_created_idx on scan_history (user_id, created_at desc);
create index scan_history_user_hash_idx on scan_history (user_id, photo_hash);
alter table pantry_items add constraint pantry_scan_fk foreign key (scan_id) references scan_history on delete set null;

-- 3) Fotografías: originales de análisis (item_id nulo) y recortes por producto.
create table pantry_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  item_id bigint references pantry_items on delete cascade,
  scan_id uuid references scan_history on delete set null,
  kind text not null check (kind in ('original', 'recorte')),
  storage_path text not null unique check (char_length(storage_path) <= 400),
  width integer check (width > 0),
  height integer check (height > 0),
  created_at timestamptz not null default now(),
  constraint pantry_recorte_needs_item check (kind <> 'recorte' or item_id is not null)
);
create index pantry_photos_user_idx on pantry_photos (user_id, created_at desc);
create index pantry_photos_item_idx on pantry_photos (item_id);

-- 4) Historial de cambios de productos (se conserva aunque se borre el producto).
create table pantry_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  item_id bigint,
  action text not null check (action in ('creado', 'modificado', 'consumido', 'eliminado')),
  previous jsonb,
  new jsonb,
  created_at timestamptz not null default now()
);
create index pantry_history_user_created_idx on pantry_history (user_id, created_at desc);

-- 5) Límites editables y cuota de IA atómica.
create table if not exists app_settings (
  key text primary key,
  value integer not null check (value >= 0),
  updated_at timestamptz not null default now()
);
insert into app_settings (key, value) values
  ('ai_daily_limit_user', 5),
  ('ai_global_daily_limit', 500),
  ('max_upload_bytes', 5242880)
on conflict (key) do nothing;

create table ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);
create table ai_global_usage (
  day date primary key,
  count integer not null default 0 check (count >= 0)
);
create table ai_slots (
  user_id uuid primary key references auth.users on delete cascade,
  started_at timestamptz not null default now()
);

create or replace function consume_ai_quota()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Europe/Madrid')::date;
  v_user_limit integer;
  v_global_limit integer;
  v_user_count integer;
  v_global_count integer;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  select value into v_user_limit from app_settings where key = 'ai_daily_limit_user';
  select value into v_global_limit from app_settings where key = 'ai_global_daily_limit';
  insert into ai_usage (user_id, day, count) values (v_uid, v_day, 0) on conflict (user_id, day) do nothing;
  insert into ai_global_usage (day, count) values (v_day, 0) on conflict (day) do nothing;
  select count into v_user_count from ai_usage where user_id = v_uid and day = v_day for update;
  select count into v_global_count from ai_global_usage where day = v_day for update;
  if v_user_count >= v_user_limit then return jsonb_build_object('ok', false, 'reason', 'user_limit', 'limit', v_user_limit); end if;
  if v_global_count >= v_global_limit then return jsonb_build_object('ok', false, 'reason', 'global_limit'); end if;
  update ai_usage set count = count + 1 where user_id = v_uid and day = v_day;
  update ai_global_usage set count = count + 1 where day = v_day;
  return jsonb_build_object('ok', true, 'remaining', v_user_limit - v_user_count - 1);
end $$;

create or replace function refund_ai_quota()
returns void
language plpgsql security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Europe/Madrid')::date;
begin
  if auth.uid() is null then return; end if;
  update ai_usage set count = greatest(count - 1, 0) where user_id = auth.uid() and day = v_day;
  update ai_global_usage set count = greatest(count - 1, 0) where day = v_day;
end $$;

create or replace function acquire_ai_slot()
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_got boolean;
begin
  if auth.uid() is null then return false; end if;
  insert into ai_slots (user_id, started_at) values (auth.uid(), now())
  on conflict (user_id) do update set started_at = now() where ai_slots.started_at < now() - interval '2 minutes'
  returning true into v_got;
  return coalesce(v_got, false);
end $$;

create or replace function release_ai_slot()
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  delete from ai_slots where user_id = auth.uid();
end $$;

revoke all on function consume_ai_quota() from public, anon;
revoke all on function refund_ai_quota() from public, anon;
revoke all on function acquire_ai_slot() from public, anon;
revoke all on function release_ai_slot() from public, anon;
grant execute on function consume_ai_quota() to authenticated;
grant execute on function refund_ai_quota() to authenticated;
grant execute on function acquire_ai_slot() to authenticated;
grant execute on function release_ai_slot() to authenticated;

-- 6) RLS: solo el propietario y solo sus datos.
alter table scan_history enable row level security;
alter table pantry_photos enable row level security;
alter table pantry_history enable row level security;
alter table app_settings enable row level security;
alter table ai_usage enable row level security;
alter table ai_global_usage enable row level security;
alter table ai_slots enable row level security;

create policy scans_all on scan_history for all to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid() and is_allowed());
create policy pphotos_all on pantry_photos for all to authenticated using (user_id = auth.uid() and is_allowed()) with check (user_id = auth.uid() and is_allowed());
create policy phistory_select on pantry_history for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy phistory_insert on pantry_history for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy settings_read on app_settings for select to authenticated using (is_allowed());
-- ai_usage, ai_global_usage y ai_slots: sin políticas. Solo las funciones SECURITY DEFINER los tocan.
