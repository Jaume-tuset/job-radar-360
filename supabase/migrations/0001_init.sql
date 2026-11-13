-- JOB RADAR 360 — esquema inicial (PostgreSQL / Supabase)
-- Las ofertas son globales (las escribe el job diario con service_role); todo lo personal va ligado a auth.uid() con RLS.

create extension if not exists pgcrypto;

-- ───────────── Enumerados
create type modality as enum ('presencial', 'remoto', 'hibrido', 'no_verificado');
create type track as enum ('principal', 'complementario');
create type offer_category as enum ('desarrollo', 'sistemas_soporte', 'erp_datos', 'ecommerce_marketing', 'complementario_digital', 'otros');
create type offer_status as enum ('activa', 'no_verificada', 'cerrada', 'expirada');
create type schedule_fit as enum ('si', 'parcial', 'no', 'desconocido');
create type skill_level as enum ('profesional', 'medio', 'exposicion');
create type user_offer_status as enum ('pendiente', 'favorita', 'enviada', 'entrevista', 'rechazada', 'descartada', 'contratado');
create type run_status as enum ('running', 'ok', 'partial', 'error', 'skipped');

-- ───────────── Perfil
create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text,
  home_city text not null default 'Xàtiva',
  home_lat double precision not null default 38.9904,
  home_lon double precision not null default -0.5186,
  headline text,
  analysis jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table profile_experience (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  company text not null,
  role text not null,
  start_date date not null,
  end_date date,
  highlights text[] not null default '{}',
  is_tech boolean not null default true,
  constraint exp_dates check (end_date is null or end_date >= start_date)
);
create index on profile_experience (user_id);

create table profile_skills (
  user_id uuid not null references auth.users on delete cascade,
  skill text not null,
  level skill_level not null,
  evidence text,
  primary key (user_id, skill)
);

create table preferences (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ───────────── Catálogo
create table sources (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('api', 'manual')),
  terms text,
  enabled boolean not null default true,
  last_ok_at timestamptz,
  last_error text,
  last_error_at timestamptz
);

create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null unique,
  website text,
  is_excluded boolean not null default false,
  created_at timestamptz not null default now()
);

-- array_to_string es STABLE; las columnas generadas exigen funciones IMMUTABLE.
create or replace function public.tech_text(arr text[]) returns text
language sql immutable parallel safe set search_path = '' as $$ select coalesce(pg_catalog.array_to_string(arr, ' '), '') $$;

create table offers (
  id uuid primary key default gen_random_uuid(),
  short_id text generated always as (upper(substr(replace(id::text, '-', ''), 1, 8))) stored,
  fingerprint text not null,
  source_id text not null references sources(id),
  external_id text not null,
  url text not null check (url ~* '^https?://'),
  title text not null,
  company_id uuid references companies(id),
  company_name text,
  city text,
  province text,
  country text,
  lat double precision,
  lon double precision,
  distance_km integer check (distance_km >= 0),
  modality modality not null,
  hybrid_days_onsite smallint check (hybrid_days_onsite between 0 and 5),
  remote_pct smallint check (remote_pct between 0 and 100),
  remote_region text,
  track track not null,
  category offer_category not null,
  job_type text,
  contract_type text,
  salary_min numeric,
  salary_max numeric,
  salary_period text check (salary_period in ('anual', 'mensual', 'hora')),
  salary_currency text,
  salary_is_estimate boolean not null default false,
  salary_text text,
  salary_annual_min integer,
  salary_annual_max integer,
  salary_monthly_min integer,
  salary_monthly_max integer,
  net_monthly_estimate integer,
  technologies text[] not null default '{}',
  tags text[] not null default '{}',
  languages text[] not null default '{}',
  experience_years smallint,
  seniority text,
  schedule text,
  schedule_fit schedule_fit not null default 'desconocido',
  description text not null default '',
  score_total smallint not null check (score_total between 0 and 100),
  score_tech smallint not null,
  score_experience smallint not null,
  score_economic smallint not null,
  score_schedule smallint not null,
  score_geo smallint not null,
  score_label text not null,
  score_reasons jsonb not null default '[]'::jsonb,
  status offer_status not null default 'activa',
  published_at timestamptz,
  detected_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_verified_at timestamptz,
  closed_at timestamptz,
  missed_runs smallint not null default 0,
  times_republished smallint not null default 0,
  search_text tsvector generated always as (
    to_tsvector('spanish'::regconfig, coalesce(title, '') || ' ' || coalesce(company_name, '') || ' ' || coalesce(city, '') || ' ' || public.tech_text(technologies))
  ) stored,
  unique (source_id, external_id)
);
create index offers_fingerprint_idx on offers (fingerprint);
create index offers_status_score_idx on offers (status, score_total desc);
create index offers_modality_idx on offers (modality, track);
create index offers_detected_idx on offers (detected_at desc);
create index offers_search_idx on offers using gin (search_text);
create index offers_tech_idx on offers using gin (technologies);

create table offer_history (
  id bigint generated always as identity primary key,
  offer_id uuid not null references offers on delete cascade,
  run_id uuid,
  changed_at timestamptz not null default now(),
  event text not null, -- detectada | actualizada | cerrada | republicada | expirada | verificada
  field text,
  old_value text,
  new_value text
);
create index on offer_history (offer_id, changed_at desc);
create index on offer_history (changed_at desc);

-- ───────────── Ejecuciones
create table runs (
  id uuid primary key default gen_random_uuid(),
  trigger text not null check (trigger in ('cron', 'manual', 'retry')),
  status run_status not null default 'running',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  source_logs jsonb not null default '[]'::jsonb,
  rejected jsonb not null default '{}'::jsonb,
  errors jsonb not null default '[]'::jsonb
);
-- Protección contra ejecuciones simultáneas: solo puede haber UNA en curso.
create unique index runs_single_running on runs ((true)) where status = 'running';
create index on runs (started_at desc);

-- ───────────── Uso personal
create table user_offers (
  user_id uuid not null references auth.users on delete cascade,
  offer_id uuid not null references offers on delete cascade,
  status user_offer_status not null default 'pendiente',
  favorite boolean not null default false,
  notes text,
  applied_at timestamptz,
  next_step text,
  next_step_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, offer_id)
);
create index on user_offers (user_id, status);

create table application_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  offer_id uuid not null references offers on delete cascade,
  status user_offer_status not null,
  note text,
  created_at timestamptz not null default now()
);
create index on application_events (user_id, offer_id, created_at desc);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null, -- resumen | nueva | alta_compatibilidad | salario | cierre | fallo
  title text not null,
  body text,
  offer_id uuid references offers on delete set null,
  run_id uuid references runs on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  email_sent_at timestamptz,
  push_sent_at timestamptz
);
create index on notifications (user_id, created_at desc);

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- ───────────── RLS
alter table profiles enable row level security;
alter table profile_experience enable row level security;
alter table profile_skills enable row level security;
alter table preferences enable row level security;
alter table sources enable row level security;
alter table companies enable row level security;
alter table offers enable row level security;
alter table offer_history enable row level security;
alter table runs enable row level security;
alter table user_offers enable row level security;
alter table application_events enable row level security;
alter table notifications enable row level security;
alter table push_subscriptions enable row level security;

-- Datos personales: solo su propietario.
create policy own_profiles on profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_exp on profile_experience for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_skills on profile_skills for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_prefs on preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_user_offers on user_offers for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_events on application_events for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_notifications on notifications for select to authenticated using (user_id = auth.uid());
create policy own_notifications_upd on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_push on push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Datos compartidos: lectura para usuarios autenticados; escritura solo service_role (bypass RLS).
-- Lista blanca de usuarios: solo los emails de allowed_users ven datos (evita que un registro accidental lea nada).
create table allowed_users (email text primary key);
alter table allowed_users enable row level security;
create or replace function is_allowed() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from allowed_users where email = (auth.jwt() ->> 'email'));
$$;
create policy read_sources on sources for select to authenticated using (is_allowed());
create policy upd_sources on sources for update to authenticated using (is_allowed()) with check (is_allowed());
create policy read_companies on companies for select to authenticated using (is_allowed());
create policy read_offers on offers for select to authenticated using (is_allowed());
create policy read_history on offer_history for select to authenticated using (is_allowed());
create policy read_runs on runs for select to authenticated using (is_allowed());

-- Ofertas añadidas a mano (LinkedIn, Indeed…): se insertan vía API del servidor con service_role tras validar.

-- ───────────── Vistas de apoyo
create or replace view salary_stats with (security_invoker = true) as
select track, category, modality,
  count(*) filter (where salary_annual_min is not null and not salary_is_estimate) as with_salary,
  count(*) as total,
  round(avg((salary_annual_min + coalesce(salary_annual_max, salary_annual_min)) / 2.0) filter (where salary_annual_min is not null and not salary_is_estimate)) as avg_annual,
  percentile_cont(0.5) within group (order by (salary_annual_min + coalesce(salary_annual_max, salary_annual_min)) / 2.0) filter (where salary_annual_min is not null and not salary_is_estimate) as median_annual,
  min(salary_annual_min) filter (where not salary_is_estimate) as min_annual,
  max(salary_annual_max) filter (where not salary_is_estimate) as max_annual
from offers where status in ('activa', 'no_verificada')
group by track, category, modality;

-- ───────────── Fuentes iniciales
insert into sources (id, name, kind, terms) values
  ('adzuna', 'Adzuna España', 'api', 'Plan gratuito con límite diario. salary_is_predicted → salario estimado.'),
  ('infojobs', 'InfoJobs', 'api', 'API oficial; requiere app registrada en developer.infojobs.net.'),
  ('jooble', 'Jooble', 'api', 'Clave gratuita bajo solicitud.'),
  ('remotive', 'Remotive', 'api', 'Máx. 4 llamadas/día; enlazar a Remotive.'),
  ('jobicy', 'Jobicy', 'api', 'Citar Jobicy con enlace directo.'),
  ('himalayas', 'Himalayas', 'api', 'API pública de búsqueda.'),
  ('remoteok', 'Remote OK', 'api', 'Mencionar Remote OK y enlazar.'),
  ('arbeitnow', 'Arbeitnow', 'api', 'API gratuita; solo remotas sin alemán.'),
  ('manual', 'Alta manual', 'manual', 'LinkedIn, Indeed, Tecnoempleo, Glassdoor, Welcome to the Jungle, LABORA, SEPE… (sin API autorizada).');
