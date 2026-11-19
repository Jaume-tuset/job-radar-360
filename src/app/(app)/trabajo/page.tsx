import Link from "next/link";
import { OfferList } from "@/components/OfferList";
import { RunButton } from "@/components/RunButton";
import { PageHeader, fmtDate } from "@/components/ui";
import { madridNow, nextScheduledRun } from "@/lib/pipeline";
import { LIST_COLS, type OfferRow } from "@/lib/queries";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const sb = await supabaseServer();
  const m = madridNow();
  // Medianoche de Madrid aproximada a UTC-2 h (cubre horario de verano e invierno).
  const todayStart = new Date(Date.parse(`${m.date}T00:00:00Z`) - 2 * 3600_000).toISOString();
  const active = () => sb.from("offers").select("id", { count: "exact", head: true }).in("status", ["activa", "no_verificada"]);

  const [total, today, pres, rem, hib, high, withSal, comp, cast, saved, applied, lastRun, top, sources] = await Promise.all([
    active(),
    active().gte("detected_at", todayStart),
    active().eq("modality", "presencial").eq("track", "principal"),
    active().eq("modality", "remoto").eq("track", "principal"),
    active().eq("modality", "hibrido").eq("track", "principal"),
    active().gte("score_total", 80),
    active().not("salary_annual_min", "is", null).eq("salary_is_estimate", false),
    active().eq("track", "complementario").neq("category", "casting"),
    active().eq("category", "casting"),
    sb.from("user_offers").select("offer_id", { count: "exact", head: true }).eq("favorite", true),
    sb.from("user_offers").select("offer_id", { count: "exact", head: true }).in("status", ["enviada", "entrevista", "contratado"]),
    sb.from("runs").select("id, status, started_at, finished_at, stats, trigger").order("started_at", { ascending: false }).limit(1).maybeSingle(),
    sb.from("offers").select(LIST_COLS).in("status", ["activa", "no_verificada"]).gte("detected_at", new Date(Date.now() - 3 * 86400000).toISOString()).order("score_total", { ascending: false }).limit(8),
    sb.from("sources").select("id, name, last_ok_at, last_error").order("id"),
  ]);

  const kpis: [string, number | null | undefined, string, string?][] = [
    ["Ofertas activas", total.count, "/ofertas?panel=todas"],
    ["Nuevas hoy", today.count, "/ofertas?panel=todas&since=1&sort=recent", "text-accent"],
    ["Presenciales", pres.count, "/ofertas?panel=presencial"],
    ["Remotas", rem.count, "/ofertas?panel=remoto"],
    ["Híbridas", hib.count, "/ofertas?panel=hibrido"],
    ["Compatibilidad ≥ 80%", high.count, "/ofertas?panel=todas&minScore=80", "text-good"],
    ["Con salario publicado", withSal.count, "/ofertas?panel=todas&withSalary=1"],
    ["Complementarias", comp.count, "/ofertas?panel=complementario"],
    ["Castings", cast.count, "/ofertas?panel=castings"],
    ["Guardadas", saved.count, "/candidaturas?f=favoritas", "text-warn"],
    ["Candidaturas enviadas", applied.count, "/candidaturas"],
  ];
  const run = lastRun.data;
  const runColor = run?.status === "ok" ? "text-good" : run?.status === "partial" ? "text-warn" : run?.status === "running" ? "text-info" : "text-bad";
  const runLabel: Record<string, string> = { ok: "Correcta", partial: "Con incidencias", error: "Fallida", running: "En curso", skipped: "Omitida" };

  return (
    <>
      <PageHeader title="Dashboard" desc={`Radar de empleo · ${fmtDate(new Date().toISOString(), true)}`}>
        <RunButton />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map(([label, value, href, color]) => (
          <Link key={label} href={href} className="card p-4 transition hover:border-line-2">
            <div className="text-xs text-muted">{label}</div>
            <div className={`kpi-num mt-1 ${color ?? ""}`}>{value ?? 0}</div>
          </Link>
        ))}
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="card p-4">
          <div className="text-xs text-muted">Última actualización</div>
          {run ? (
            <div className="mt-1">
              <span className="text-sm font-medium">{fmtDate(run.started_at, true)}</span>
              <span className={`ml-2 text-sm ${runColor}`}>{runLabel[run.status] ?? run.status}</span>
              <span className="ml-2 text-xs text-faint">({run.trigger})</span>
              {run.stats && (run.stats as Record<string, number>).inserted != null && (
                <div className="mt-1 text-xs text-muted">
                  {(run.stats as Record<string, number>).inserted} nuevas · {(run.stats as Record<string, number>).updated} actualizadas · {(run.stats as Record<string, number>).closed} cerradas ·{" "}
                  <Link href="/historial" className="text-accent">
                    ver registro
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-1 text-sm text-muted">Aún no se ha ejecutado ninguna búsqueda.</div>
          )}
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">Próxima actualización automática</div>
          <div className="mt-1 text-sm font-medium">{fmtDate(nextScheduledRun().toISOString(), true)} (15:00 Europe/Madrid)</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {(sources.data ?? []).filter((s) => s.id !== "manual").map((s) => (
              <span key={s.id} title={s.last_error ?? ""} className={`chip ${s.last_error ? (s.last_error.startsWith("Falta") ? "text-faint" : "text-bad") : s.last_ok_at ? "text-good" : "text-faint"}`}>
                {s.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-3 mt-7 flex items-end justify-between">
        <h2 className="text-sm font-semibold">Mejores ofertas de los últimos 3 días</h2>
        <Link href="/ofertas?panel=todas&since=3" className="text-xs text-accent">
          Ver todas →
        </Link>
      </div>
      {top.data?.length ? (
        <OfferList offers={top.data as unknown as OfferRow[]} panel="todas" />
      ) : (
        <div className="card p-6 text-sm text-muted">Sin ofertas nuevas en los últimos 3 días. Ejecuta una búsqueda o revisa las fuentes en Configuración.</div>
      )}
    </>
  );
}
