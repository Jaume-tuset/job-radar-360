import { expiryFor } from "./expiry";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { collect } from "./collect";
import { norm } from "./geo";
import { notifyRun } from "./notify";
import { DEFAULT_PREFERENCES, mergePreferences } from "./profile";
import { supabaseAdmin } from "./supabase/admin";
import { env } from "./env";
import type { NormalizedOffer, Preferences } from "./types";

type Trigger = "cron" | "manual" | "retry";
const CLOSE_AFTER_MISSED_RUNS = 2;
const STALE_RUN_MINUTES = 15;

export function madridNow(d = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour), minute: Number(parts.minute) };
}

/** Próxima ejecución programada (15:00 Madrid) como Date UTC. */
export function nextScheduledRun(now = new Date()): Date {
  for (let addDays = 0; addDays < 3; addDays++) {
    for (const utcHour of [13, 14]) {
      const c = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + addDays, utcHour, 0));
      if (c > now && madridNow(c).hour === 15) return c;
    }
  }
  return new Date(now.getTime() + 86400000);
}

export async function ownerContext(sb: SupabaseClient): Promise<{ userId: string | null; email: string; prefs: Preferences }> {
  const email = env.ownerEmail().toLowerCase();
  const { data } = await sb.auth.admin.listUsers({ page: 1, perPage: 50 });
  const user = data?.users.find((u) => u.email?.toLowerCase() === email) ?? null;
  let prefs = DEFAULT_PREFERENCES;
  if (user) {
    const { data: p } = await sb.from("preferences").select("data").eq("user_id", user.id).maybeSingle();
    if (p?.data) prefs = mergePreferences(p.data as Partial<Preferences>);
  }
  return { userId: user?.id ?? null, email, prefs };
}

const chunk = <T,>(arr: T[], n: number) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

export function toRow(o: NormalizedOffer, companyId: string | null = null) {
  return {
    expires_at: expiryFor(o),
    fingerprint: o.fingerprint,
    source_id: o.sourceId,
    external_id: o.externalId,
    url: o.url,
    title: o.title.slice(0, 300),
    company_id: companyId,
    company_name: o.company,
    city: o.city,
    province: o.province,
    country: o.country ?? (o.modality === "remoto" ? null : "España"),
    lat: o.lat,
    lon: o.lon,
    distance_km: o.distanceKm,
    modality: o.modality,
    hybrid_days_onsite: o.hybridDaysOnsite,
    remote_pct: o.remotePct,
    remote_region: o.remoteRegion?.slice(0, 500) ?? null,
    track: o.track,
    category: o.category,
    job_type: o.jobType,
    contract_type: o.contractType,
    salary_min: o.salaryMin,
    salary_max: o.salaryMax,
    salary_period: o.salaryPeriod,
    salary_currency: o.salaryCurrency,
    salary_is_estimate: o.salaryIsEstimate,
    salary_text: o.salaryText,
    salary_annual_min: o.salaryAnnualMin,
    salary_annual_max: o.salaryAnnualMax,
    salary_monthly_min: o.salaryMonthlyMin,
    salary_monthly_max: o.salaryMonthlyMax,
    net_monthly_estimate: o.netMonthlyEstimate,
    technologies: o.technologies,
    tags: o.tags.slice(0, 20),
    languages: o.languages,
    experience_years: o.experienceYears,
    seniority: o.seniority,
    schedule: o.schedule,
    schedule_fit: o.scheduleFit,
    description: o.description.slice(0, 20000),
    score_total: o.score.total,
    score_tech: o.score.tech,
    score_experience: o.score.experience,
    score_economic: o.score.economic,
    score_schedule: o.score.schedule,
    score_geo: o.score.geo,
    score_label: o.score.label,
    score_reasons: o.score.reasons,
    published_at: o.publishedAt,
  };
}

/** Campos vigilados para el historial de cambios. */
const WATCHED: [keyof ReturnType<typeof toRow>, string][] = [
  ["salary_annual_min", "salario mínimo"],
  ["salary_annual_max", "salario máximo"],
  ["modality", "modalidad"],
  ["city", "ubicación"],
  ["distance_km", "distancia"],
  ["title", "puesto"],
];

export interface RunOutcome {
  runId: string | null;
  status: "ok" | "partial" | "error" | "skipped";
  message: string;
  stats?: Record<string, number>;
}

export async function runRadar(trigger: Trigger): Promise<RunOutcome> {
  const sb = supabaseAdmin();

  // 1) Ejecuciones colgadas → error (si Vercel cortó la función a mitad).
  await sb
    .from("runs")
    .update({ status: "error", finished_at: new Date().toISOString(), errors: [{ stage: "watchdog", message: `Sin finalizar tras ${STALE_RUN_MINUTES} min` }] })
    .eq("status", "running")
    .lt("started_at", new Date(Date.now() - STALE_RUN_MINUTES * 60000).toISOString());

  // 2) Bloqueo: el índice único parcial impide dos 'running' a la vez.
  const { data: run, error: lockErr } = await sb.from("runs").insert({ trigger }).select("id").single();
  if (lockErr || !run) return { runId: null, status: "skipped", message: "Ya hay una ejecución en curso" };
  const runId = run.id as string;
  const errors: { stage: string; message: string }[] = [];
  const now = new Date().toISOString();

  try {
    const owner = await ownerContext(sb);
    const result = await collect(owner.prefs);
    const okSources = result.sourceLogs.filter((l) => l.status === "ok").map((l) => l.sourceId);
    for (const l of result.sourceLogs) {
      if (l.status === "error") errors.push({ stage: `fuente:${l.sourceId}`, message: l.error ?? "error" });
      await sb
        .from("sources")
        .update(l.status === "ok" ? { last_ok_at: now, last_error: null } : l.status === "error" ? { last_error: l.error, last_error_at: now } : { last_error: l.error })
        .eq("id", l.sourceId);
    }

    // 3) Empresas
    const companyIds = new Map<string, string>();
    const names = [...new Map(result.offers.filter((o) => o.company).map((o) => [norm(o.company!), o.company!])).entries()];
    for (const part of chunk(names, 200)) {
      const { data } = await sb
        .from("companies")
        .upsert(part.map(([n, name]) => ({ normalized_name: n, name })), { onConflict: "normalized_name", ignoreDuplicates: false })
        .select("id, normalized_name");
      data?.forEach((c) => companyIds.set(c.normalized_name, c.id));
    }

    // 4) Existentes por (fuente, id externo) o por huella
    const existingByKey = new Map<string, Record<string, unknown>>();
    const existingByFp = new Map<string, Record<string, unknown>>();
    const cols = "id, source_id, external_id, fingerprint, status, salary_annual_min, salary_annual_max, modality, city, distance_km, title, times_republished";
    for (const part of chunk(result.offers.map((o) => o.fingerprint), 150)) {
      const { data } = await sb.from("offers").select(cols).in("fingerprint", part);
      data?.forEach((r) => existingByFp.set(r.fingerprint, r));
    }
    for (const src of new Set(result.offers.map((o) => o.sourceId))) {
      const ids = result.offers.filter((o) => o.sourceId === src).map((o) => o.externalId);
      for (const part of chunk(ids, 150)) {
        const { data } = await sb.from("offers").select(cols).eq("source_id", src).in("external_id", part);
        data?.forEach((r) => existingByKey.set(`${r.source_id}|${r.external_id}`, r));
      }
    }

    const inserts: ReturnType<typeof toRow>[] = [];
    const history: Record<string, unknown>[] = [];
    let updated = 0;
    let republished = 0;
    const newOffers: NormalizedOffer[] = [];

    for (const o of result.offers) {
      const row = toRow(o, o.company ? companyIds.get(norm(o.company)) ?? null : null);
      const prev = existingByKey.get(`${o.sourceId}|${o.externalId}`) ?? existingByFp.get(o.fingerprint);
      if (!prev) {
        inserts.push(row);
        newOffers.push(o);
        continue;
      }
      const wasClosed = prev.status === "cerrada" || prev.status === "expirada";
      const changes = WATCHED.filter(([k]) => String(prev[k] ?? "") !== String(row[k] ?? ""));
      // Si la versión existente es de otra fuente, no se pisa su (source_id, external_id).
      const { source_id: _s, external_id: _e, ...rest } = row;
      const upd = {
        ...(prev.source_id === o.sourceId ? row : rest),
        status: "activa",
        last_seen_at: now,
        last_verified_at: now,
        missed_runs: 0,
        closed_at: null,
        ...(wasClosed ? { times_republished: Number(prev.times_republished ?? 0) + 1 } : {}),
      };
      const { error } = await sb.from("offers").update(upd).eq("id", prev.id as string);
      if (error) {
        errors.push({ stage: "update", message: error.message });
        continue;
      }
      updated++;
      if (wasClosed) {
        republished++;
        history.push({ offer_id: prev.id, run_id: runId, event: "republicada" });
      }
      for (const [k, label] of changes) {
        history.push({ offer_id: prev.id, run_id: runId, event: "actualizada", field: label, old_value: prev[k] == null ? null : String(prev[k]), new_value: row[k] == null ? null : String(row[k]) });
      }
    }

    const insertedIds: { id: string; score_total: number; fingerprint: string }[] = [];
    for (const part of chunk(inserts, 100)) {
      const { data, error } = await sb
        .from("offers")
        .upsert(part.map((r) => ({ ...r, last_verified_at: now })), { onConflict: "source_id,external_id", ignoreDuplicates: true })
        .select("id, score_total, fingerprint");
      if (error) errors.push({ stage: "insert", message: error.message });
      data?.forEach((d) => {
        insertedIds.push(d);
        history.push({ offer_id: d.id, run_id: runId, event: "detectada" });
      });
    }

    // 4b) Caducadas: fecha límite pasada (convocatoria o vida máxima) → expirada, fuera de los paneles.
    const { data: expiredRows } = await sb.from("offers").select("id").in("status", ["activa", "no_verificada"]).lt("expires_at", now).limit(2000);
    for (const e of expiredRows ?? []) {
      await sb.from("offers").update({ status: "expirada", closed_at: now }).eq("id", e.id);
      history.push({ offer_id: e.id, run_id: runId, event: "expirada", new_value: "Fecha límite pasada" });
    }

    // 5) No vistas hoy en fuentes que respondieron bien → no verificada → cerrada.
    let closed = 0;
    const seenKeys = new Set(result.offers.map((o) => `${o.sourceId}|${o.externalId}`));
    const seenFps = new Set(result.offers.map((o) => o.fingerprint));
    if (okSources.length) {
      const { data: active } = await sb.from("offers").select("id, source_id, external_id, fingerprint, missed_runs").in("status", ["activa", "no_verificada"]).in("source_id", okSources);
      for (const a of active ?? []) {
        if (seenKeys.has(`${a.source_id}|${a.external_id}`) || seenFps.has(a.fingerprint)) continue;
        const missed = (a.missed_runs ?? 0) + 1;
        const close = missed >= CLOSE_AFTER_MISSED_RUNS;
        await sb.from("offers").update({ missed_runs: missed, status: close ? "cerrada" : "no_verificada", ...(close ? { closed_at: now } : {}) }).eq("id", a.id);
        if (close) {
          closed++;
          history.push({ offer_id: a.id, run_id: runId, event: "cerrada", new_value: "Ya no aparece en la fuente" });
        }
      }
    }

    // 6) Ofertas manuales: comprobación del enlace (máx. 25 por ejecución, las más antiguas primero).
    const { data: manual } = await sb.from("offers").select("id, url").eq("source_id", "manual").in("status", ["activa", "no_verificada"]).order("last_verified_at", { ascending: true, nullsFirst: true }).limit(25);
    for (const m of manual ?? []) {
      const status = await checkUrl(m.url);
      if (status === "gone") {
        await sb.from("offers").update({ status: "cerrada", closed_at: now, last_verified_at: now }).eq("id", m.id);
        history.push({ offer_id: m.id, run_id: runId, event: "cerrada", new_value: "El enlace ya no existe (404/410)" });
        closed++;
      } else if (status === "ok") {
        await sb.from("offers").update({ last_verified_at: now, status: "activa" }).eq("id", m.id);
      }
    }

    for (const part of chunk(history, 500)) {
      const { error } = await sb.from("offer_history").insert(part);
      if (error) errors.push({ stage: "historial", message: error.message });
    }

    const stats = {
      fetched: result.sourceLogs.reduce((a, l) => a + l.fetched, 0),
      kept: result.offers.length,
      inserted: insertedIds.length,
      updated,
      republished,
      closed,
      sources_ok: okSources.length,
      sources_error: result.sourceLogs.filter((l) => l.status === "error").length,
      sources_skipped: result.sourceLogs.filter((l) => l.status === "skipped").length,
    };
    const status: RunOutcome["status"] = okSources.length === 0 ? "error" : errors.length ? "partial" : "ok";
    await sb.from("runs").update({ status, finished_at: new Date().toISOString(), stats, source_logs: result.sourceLogs, rejected: result.rejected, errors }).eq("id", runId);

    if (owner.userId) {
      await notifyRun(sb, {
        userId: owner.userId,
        email: owner.email,
        prefs: owner.prefs,
        runId,
        status,
        stats,
        errors,
        newOfferIds: insertedIds,
        newOffers,
      }).catch((e) => errors.push({ stage: "notificaciones", message: (e as Error).message }));
    }
    return { runId, status, message: `${stats.inserted} nuevas, ${stats.updated} actualizadas, ${stats.closed} cerradas`, stats };
  } catch (e) {
    const message = (e as Error).message;
    errors.push({ stage: "fatal", message });
    await sb.from("runs").update({ status: "error", finished_at: new Date().toISOString(), errors }).eq("id", runId);
    const owner = await ownerContext(sb).catch(() => null);
    if (owner?.userId) {
      await notifyRun(sb, { userId: owner.userId, email: owner.email, prefs: owner.prefs, runId, status: "error", stats: {}, errors, newOfferIds: [], newOffers: [] }).catch(() => {});
    }
    return { runId, status: "error", message };
  }
}

async function checkUrl(url: string): Promise<"ok" | "gone" | "unknown"> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": "JobRadar360/1.0" } });
    clearTimeout(t);
    if (res.status === 404 || res.status === 410) return "gone";
    if (res.ok) return "ok";
    return "unknown"; // 403/429 (protección antibots): no se concluye nada
  } catch {
    return "unknown";
  }
}
