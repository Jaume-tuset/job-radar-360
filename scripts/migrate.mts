/**
 * Aplica las migraciones SQL y guarda los secretos del cron en Supabase Vault,
 * leyendo todo de .env.local (los secretos nunca se escriben a mano en ningún formulario).
 *
 * Uso: npx tsx --env-file=.env.local scripts/migrate.mts            → migraciones + secretos
 *      npx tsx --env-file=.env.local scripts/migrate.mts --secrets  → solo actualizar secretos (p. ej. tras cambiar APP_URL)
 *
 * DATABASE_URL: Supabase → Connect → "Session pooler" (puerto 5432), con la contraseña de la BD.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const dbUrl = process.env.DATABASE_URL?.replace("[YOUR-PASSWORD]", encodeURIComponent(process.env.DB_PASSWORD ?? ""));
const appUrl = process.env.APP_URL?.replace(/\/$/, "");
const cronSecret = process.env.CRON_SECRET;
if (!dbUrl || /:@/.test(dbUrl)) throw new Error("Falta DATABASE_URL o DB_PASSWORD en .env.local");
if (!appUrl || !cronSecret) throw new Error("Faltan APP_URL o CRON_SECRET en .env.local");

const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
await client.connect();

async function upsertSecret(name: string, value: string) {
  const { rows } = await client.query("select id from vault.secrets where name = $1", [name]);
  if (rows.length) await client.query("select vault.update_secret($1, $2)", [rows[0].id, value]);
  else await client.query("select vault.create_secret($1, $2)", [value, name]);
  console.log(`  secreto ${name}: guardado`);
}

try {
  const onlySecrets = process.argv.includes("--secrets");
  await client.query("create table if not exists public._migrations (name text primary key, applied_at timestamptz not null default now())");
  await client.query("alter table public._migrations enable row level security");

  const dir = join(import.meta.dirname, "..", "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const { rows } = await client.query("select name from public._migrations");
  const done = new Set(rows.map((r) => r.name as string));

  for (const f of files) {
    // Los secretos deben existir antes de programar el cron.
    if (f.startsWith("0002")) await upsertSecret("app_url", appUrl), await upsertSecret("cron_secret", cronSecret);
    if (onlySecrets || done.has(f)) {
      console.log(`  ${f}: ya aplicada`);
      continue;
    }
    console.log(`  ${f}: aplicando…`);
    await client.query("begin");
    try {
      await client.query(readFileSync(join(dir, f), "utf8"));
      await client.query("insert into public._migrations(name) values ($1)", [f]);
      await client.query("commit");
      console.log(`  ${f}: OK`);
    } catch (e) {
      await client.query("rollback");
      throw new Error(`${f}: ${(e as Error).message}`);
    }
  }

  const { rows: jobs } = await client.query("select jobname, schedule from cron.job where jobname like 'job-radar%' order by jobname");
  console.log("Tareas programadas (UTC):", jobs.map((j) => `${j.jobname} [${j.schedule}]`).join(", ") || "ninguna");
} finally {
  await client.end();
}
