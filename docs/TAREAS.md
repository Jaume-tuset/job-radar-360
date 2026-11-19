# Estado del proyecto — 13-nov-2026

Producción: https://jaume-life.vercel.app (Vercel, proyecto `jaume-life`, equipo `jaume-developer`) · Supabase `job-radar-360` (Frankfurt, ref `kptvigcrjdnglwkytfjx`).

## ✅ Completado y probado en producción
- Esquema Supabase (0001–0003) con RLS, Vault (`app_url`, `cron_secret`) y 4 tareas pg_cron (15:00 Madrid + reintentos).
- Usuario propietario creado, registro público desactivado, perfil/preferencias/competencias cargados (`scripts/bootstrap.mts`).
- Búsqueda real contra la BD: 355 recibidas → 121 guardadas; repetición sin duplicados ni falsos cambios en el historial.
- Endpoint del cron en Vercel con `force=1`: ejecución completa en ~31 s (estado ok).
- pg_net → app con el secreto de Vault: 200 y salto correcto fuera de las 15:00.
- Sin sesión: `/` → login, `/api/run`, `/api/cron/daily` y `/api/documentos/*` → 401.
- Login, dashboard, panel remoto (95 ofertas) sin errores de consola.
- Página **Fuentes**: guardar configuración; lector RSS probado con un feed público real (25 entradas).
- **Documentos** en Perfil: subida a bucket privado, apertura con URL firmada de 60 s, URL pública directa rechazada, borrado (archivo + fila).
- Clasificación: puestos no técnicos con etiquetas engañosas ("Transport Planner") pasan a categoría 6 con tope 59.

## ⏳ Pendiente de verificar
- Primera ejecución automática de las 15:00 (13-nov) — ver tabla `runs` / Historial.
- Avisos push en el móvil (activar desde Configuración) e instalación como PWA.
- Ofertas presenciales y de hostelería: dependen de las claves de Adzuna/Jooble/InfoJobs.

## ⛔ Bloqueado por el propietario
- Claves gratuitas: Adzuna (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`), Jooble (`JOOBLE_API_KEY`), InfoJobs (`INFOJOBS_CLIENT_ID`, `INFOJOBS_CLIENT_SECRET`).
- Opcional: Resend (`RESEND_API_KEY`) para avisos por email.
- Recomendado: activar 2FA en Vercel y Supabase.

## Cómo añadir una clave
1. Pégala en `.env.local`.
2. Súbela a Vercel sin pasar por formularios: `vercel env add NOMBRE production --sensitive` (el valor por la entrada estándar) y `vercel deploy --prod`.

## Fuentes sin API (alta manual)
LinkedIn, Indeed, Job Today, Tecnoempleo, LABORA, Empléate/SEPE, Welcome to the Jungle: se abren desde *Fuentes* y la oferta se pega en *Añadir oferta manual*. No se rastrean.
