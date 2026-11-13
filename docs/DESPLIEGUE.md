# Despliegue paso a paso

Tiempo estimado: 25-35 min. Coste: 0 € (planes gratuitos).

## 1. Cuentas (las crea el propietario)
1. **GitHub** — repositorio **privado** `job-radar-360`.
2. **Supabase** (supabase.com) — nuevo proyecto, región **West EU (Ireland/Frankfurt)**. Guarda la contraseña de la base de datos en tu gestor.
3. **Vercel** (vercel.com) — entra con GitHub.
4. Opcionales (mejoran mucho las ofertas presenciales en Valencia/Alicante):
   - **Adzuna**: developer.adzuna.com → *Register* → `app_id` y `app_key`.
   - **Jooble**: jooble.org/api/about → solicitar clave.
   - **InfoJobs**: developer.infojobs.net → crear aplicación → `client_id` y `client_secret`.
   - **Resend** (email): resend.com → API key. Sin dominio propio, `onboarding@resend.dev` solo envía al email de tu cuenta Resend (suficiente para uso personal).

## 2. Base de datos (Supabase → SQL Editor)
1. Ejecuta `supabase/migrations/0001_init.sql`.
2. Guarda los secretos para el cron:
   ```sql
   select vault.create_secret('https://TU-APP.vercel.app', 'app_url');
   select vault.create_secret('VALOR_DE_CRON_SECRET', 'cron_secret');
   ```
3. Ejecuta `supabase/migrations/0002_cron.sql`.
4. **Authentication → Sign In / Providers → Email**: desactiva *Allow new users to sign up*.
5. **Authentication → Users → Add user**: tu email (`OWNER_EMAIL`) + contraseña, marca *Auto confirm*.

## 3. Variables de entorno
Copia `.env.example` → `.env.local` (ya generado con `CRON_SECRET` y claves VAPID) y rellena las de Supabase (*Project Settings → API*). Después:
```bash
npx tsx --env-file=.env.local scripts/bootstrap.mts
```

## 4. Vercel
1. *Add New → Project* → importa el repo.
2. Pega **todas** las variables de `.env.local` en *Settings → Environment Variables* (Production).
3. Deploy. Copia la URL (`https://xxx.vercel.app`), ponla en `APP_URL` y actualiza el secreto `app_url` de Vault si cambió:
   ```sql
   select vault.update_secret((select id from vault.secrets where name='app_url'), 'https://xxx.vercel.app');
   ```

## 5. Comprobación
- Entra en la URL → login → *Dashboard → Ejecutar búsqueda ahora*.
- Prueba del endpoint programado (desde tu terminal):
  ```bash
  curl -X POST "https://xxx.vercel.app/api/cron/daily?force=1" -H "Authorization: Bearer $CRON_SECRET"
  ```
- Supabase → *Integrations → Cron → Jobs*: deben verse 4 trabajos `job-radar-*`.
- Al día siguiente, *Historial* debe mostrar una ejecución `cron` a las 15:00.

## 6. Móvil (PWA)
- Android/Chrome: menú ⋮ → *Instalar aplicación*.
- iPhone/Safari: Compartir → *Añadir a pantalla de inicio* (necesario para recibir push en iOS).
- *Notificaciones → Activar push aquí* en cada dispositivo.
