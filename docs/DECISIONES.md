# Decisiones técnicas

**DECISIÓN #001 — Next.js + Supabase + Vercel (plan gratuito).**
Coste 0 € para un único usuario. Supabase da Postgres, Auth, RLS, pg_cron, pg_net y Vault en un solo servicio; Vercel despliega Next.js sin configuración. Descartado: VPS propio (mantenimiento, seguridad), Firebase (sin SQL ni cron nativo preciso).

**DECISIÓN #002 — Programación con pg_cron (Supabase), no con Vercel Cron.**
Vercel Cron en plan Hobby solo garantiza ejecución dentro de la hora (±59 min) y trabaja en UTC. pg_cron es puntual. Ambos usan UTC, así que se programan 13:00 y 14:00 UTC y el endpoint solo actúa si en Madrid son las 15:xx → el cambio horario verano/invierno queda resuelto sin intervención. Reintentos a las ~15:45 y ~16:30 si no hubo ejecución correcta. Descartado: GitHub Actions (retrasos frecuentes de 10-60 min).

**DECISIÓN #003 — Respuesta inmediata + trabajo en `after()`.**
pg_net espera 5 s; el endpoint responde enseguida y la recogida sigue en segundo plano (maxDuration 300 s). Un “watchdog” marca como error las ejecuciones que superen 15 min.

**DECISIÓN #004 — Bloqueo de concurrencia en la base de datos.**
Índice único parcial `runs_single_running` (solo una fila `running`). Más fiable que bloqueos en memoria en un entorno serverless.

**DECISIÓN #005 — Solo fuentes autorizadas; LinkedIn/Indeed/Glassdoor por alta manual.**
Sus condiciones prohíben la extracción automatizada y no ofrecen API pública de búsqueda. Se respeta (regla del encargo: no eludir protecciones). Adzuna y Jooble agregan muchas de esas ofertas de forma legal.

**DECISIÓN #006 — Motor de puntuación determinista (reglas), no LLM.**
Explicable (cada punto tiene una razón visible), sin coste por ejecución y reproducible. Topes duros: senior → máx. 64; lead → máx. 50; puesto no técnico → máx. 59; requisitos centrales no dominados restan. Ampliable con un LLM más adelante para leer requisitos “imprescindibles” con más precisión.

**DECISIÓN #007 — Niveles de competencia según el CV, no según el contexto adicional.**
El CV declara TypeScript, Java, Python, Docker… como “exposición sin especialización”. El contexto adicional menciona TypeScript como experiencia; prevalece el CV (fuente principal de verdad) hasta que haya evidencia (p. ej., este proyecto publicado).

**DECISIÓN #008 — Salarios: nunca inventados.**
Se guarda el texto/rango original. `salary_is_estimate=true` cuando la fuente lo predice (Adzuna `salary_is_predicted`). Conversión de divisas solo aproximada y solo para puntuar. Neto mensual = estimación orientativa (soltero, sin hijos, escala IRPF general), nunca para autónomos.

**DECISIÓN #009 — Distancia = línea recta × 1,25.**
Sin API de rutas de pago. Se etiqueta como “estimada”. Tabla de ~80 municipios de Valencia/Alicante; Adzuna aporta coordenadas propias.

**DECISIÓN #010 — Cierre de ofertas.**
Si una fuente responde bien y la oferta no aparece: 1.ª vez → “no verificada”; 2.ª → “cerrada” (con historial). Si vuelve a aparecer → “republicada”. Ofertas manuales: comprobación del enlace (404/410 → cerrada; 403/429 no concluye nada).

**DECISIÓN #011 — Autenticación con email+contraseña y lista blanca.**
Un único propietario (`OWNER_EMAIL`), registro público desactivado en Supabase y tabla `allowed_users` en las políticas RLS: aunque alguien lograra registrarse, no vería datos.

**DECISIÓN #012 — Sin cacheComponents/PPR.**
Toda la app depende de la sesión; desactivarlo simplifica sin coste de rendimiento apreciable.
