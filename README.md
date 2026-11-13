# JOB RADAR 360

Radar personal de empleo: busca ofertas cada día a las **15:00 (Europe/Madrid)** en fuentes autorizadas, las verifica, deduplica, puntúa (0-100) contra el perfil profesional y las muestra en un dashboard privado instalable como PWA.

- **Stack:** Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (PostgreSQL + Auth + RLS + pg_cron + Vault) · Vercel.
- **Fuentes automáticas:** Adzuna*, InfoJobs*, Jooble* (*clave gratuita), Remotive, Jobicy, Himalayas, Remote OK, Arbeitnow.
- **Fuentes manuales** (sin API autorizada, no se hace scraping): LinkedIn, Indeed, Tecnoempleo, Glassdoor, Welcome to the Jungle, LABORA, SEPE… → formulario “Añadir oferta manual”.

## Documentación
- [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md) — puesta en marcha paso a paso.
- [docs/MANTENIMIENTO.md](docs/MANTENIMIENTO.md) — operación diaria, fuentes nuevas, copias, incidencias.
- [docs/DECISIONES.md](docs/DECISIONES.md) — decisiones técnicas y alternativas descartadas.
- [docs/TAREAS.md](docs/TAREAS.md) — estado: completado / pendiente / bloqueado.

## Comandos
```bash
npm run dev                                                   # local (requiere .env.local)
npx tsx --env-file-if-exists=.env.local scripts/dry-run.mts   # recogida real SIN base de datos → dry-run.json
npx tsx --env-file=.env.local scripts/bootstrap.mts           # inicializa propietario/perfil en Supabase
npm run build
```

> Repositorio **privado**: contiene el análisis del perfil profesional (sin datos de contacto).
