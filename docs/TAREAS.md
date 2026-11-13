# Estado del proyecto — 13-nov-2026

## ✅ Completado y probado
- CV analizado (`CV_Jaume_Tuset_2026.pdf`) → perfil estructurado (`src/lib/profile.ts`, `src/lib/profile-analysis.ts`, página /perfil).
- 8 adaptadores de fuentes. **Probadas con datos reales hoy:** Remotive, Jobicy, Himalayas, Remote OK, Arbeitnow (≈355 ofertas recibidas → 121 válidas tras filtros).
- Motor de compatibilidad 0-100 (35/20/20/15/10) con justificación, topes por requisitos imprescindibles y exclusiones (competidores de señalización, carretillero, logística, idiomas no dominados, remotos solo-EE. UU.).
- Clasificación presencial/remoto/híbrido, objetivo A vs B, 6 categorías, compatibilidad horaria real.
- Deduplicación entre fuentes por huella.
- Build de producción sin errores (Next.js 16, TypeScript estricto).

## ✅ Implementado, PENDIENTE de probar (necesita Supabase/Vercel)
- Esquema PostgreSQL con RLS, índices, historial, ejecuciones, candidaturas, notificaciones, push.
- Pipeline diario: bloqueo de concurrencia, reintentos por fuente, actualización, detección de cambios/cierres/republicaciones, registro de errores.
- Programación 15:00 Europe/Madrid (pg_cron) + reintentos + watchdog.
- Dashboard, paneles presencial/remoto/híbrido/complementario, filtros combinables, ficha, candidaturas (kanban), salarios, historial, configuración, notificaciones, alta manual, login, PWA.
- Email (Resend) y push (Web Push, claves VAPID ya generadas en `.env.local`).

## ⛔ Bloqueado por el propietario
1. Crear Supabase + Vercel + repo GitHub privado (docs/DESPLIEGUE.md).
2. Claves gratuitas Adzuna / Jooble / InfoJobs → **imprescindibles para ofertas presenciales en Valencia/Alicante** (las APIs sin clave solo dan remoto).
3. (Opcional) Resend para email.

## Pendiente tras desbloquear
- Aplicar migraciones, bootstrap, desplegar, ejecutar manual + `force=1`, verificar ejecución automática del día siguiente, probar en móvil.
- Afinar pesos con las primeras ofertas presenciales reales.
