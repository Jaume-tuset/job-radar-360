# Mantenimiento

## Operación diaria
- 15:00 Madrid: pg_cron → `POST /api/cron/daily` → recogida → BD → notificaciones. Reintentos ~15:45 y ~16:30 si falló.
- Registro: *Historial* (cada ejecución con fuentes, descartes y errores) y tabla `runs`. Logs de Vercel: *Project → Logs*, filtrar `[radar]`.
- Fallos: se crea una notificación `fallo` (in-app + email + push si están activos).

## Diagnóstico rápido
| Síntoma | Comprobación |
|---|---|
| No hay ejecución a las 15:00 | Supabase SQL: `select * from cron.job_run_details order by start_time desc limit 10;` y `select * from net._http_response order by created desc limit 5;` |
| 401 en el cron | `cron_secret` (Vault) ≠ `CRON_SECRET` (Vercel) |
| Ejecución “running” eterna | El watchdog la marca como error a los 15 min; la siguiente funciona |
| Una fuente siempre en error | *Configuración → Fuentes*; desactivarla no afecta a las demás |

## Cambiar la hora
Edita `0002_cron.sql` (horas UTC) y la comprobación `m.hour !== 15` de `src/app/api/cron/daily/route.ts`.

## Añadir una fuente
1. Crea un `SourceAdapter` en `src/lib/sources/index.ts` (mapea a `RawOffer`; lo ausente = `null`, nunca inventado).
2. Añádelo a `SOURCES` y a la tabla `sources` (`insert into sources ...`).
3. Prueba sin BD: `npx tsx --env-file-if-exists=.env.local scripts/dry-run.mts`.

## Ajustar el motor de compatibilidad
- Competencias y niveles: `src/lib/profile.ts` (`SKILLS`).
- Pesos y topes: `src/lib/scoring.ts`. Detección de modalidad/horario/idiomas/exclusiones: `src/lib/classify.ts`.
- Las ofertas ya guardadas se re-puntúan cuando vuelven a aparecer en la siguiente ejecución.

## Copias de seguridad
- Plan gratuito de Supabase: sin backups diarios descargables garantizados → exporta semanalmente:
  `pg_dump "postgresql://postgres:[PASS]@db.[REF].supabase.co:5432/postgres" -n public -Fc -f radar-$(date +%F).dump`
  (o *Database → Backups* si se pasa a Pro).
- Los datos críticos son `user_offers`, `application_events` y `preferences`.

## Seguridad
- `SUPABASE_SERVICE_ROLE_KEY` y `CRON_SECRET` solo en Vercel/`.env.local` (ignorado por Git). Rotarlas si se filtran.
- RLS activo en todas las tablas; lectura de ofertas solo para emails en `allowed_users`.
- Registro público desactivado en Supabase Auth.
