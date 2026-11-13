import Link from "next/link";
import { PageHeader, fmtDate } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Run = { id: string; trigger: string; status: string; started_at: string; finished_at: string | null; stats: Record<string, number>; source_logs: { sourceId: string; status: string; fetched: number; kept: number; ms: number; error?: string }[]; rejected: Record<string, number>; errors: { stage: string; message: string }[] };

export default async function History() {
  const sb = await supabaseServer();
  const [{ data: runs }, { data: changes }] = await Promise.all([
    sb.from("runs").select("*").order("started_at", { ascending: false }).limit(30),
    sb.from("offer_history").select("changed_at, event, field, old_value, new_value, offers(id, title, company_name)").neq("event", "detectada").order("changed_at", { ascending: false }).limit(80),
  ]);
  const color: Record<string, string> = { ok: "text-good", partial: "text-warn", error: "text-bad", running: "text-info", skipped: "text-muted" };
  return (
    <>
      <PageHeader title="Historial" desc="Registro de cada ejecución (automática y manual), fuentes consultadas, errores y cambios detectados en las ofertas." />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3">
          {((runs ?? []) as Run[]).map((r) => (
            <details key={r.id} className="card p-4">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className={`font-medium ${color[r.status]}`}>{r.status.toUpperCase()}</span>
                <span>{fmtDate(r.started_at, true)}</span>
                <span className="chip">{r.trigger}</span>
                {r.finished_at && <span className="text-xs text-faint">{Math.round((+new Date(r.finished_at) - +new Date(r.started_at)) / 1000)} s</span>}
                {r.stats?.inserted != null && (
                  <span className="text-xs text-muted">
                    {r.stats.fetched} revisadas · {r.stats.kept} válidas · {r.stats.inserted} nuevas · {r.stats.updated} actualizadas · {r.stats.closed} cerradas
                  </span>
                )}
              </summary>
              <div className="mt-3 grid gap-4 text-xs md:grid-cols-2">
                <div>
                  <div className="mb-1 font-medium text-muted">Fuentes</div>
                  <ul className="space-y-0.5">
                    {(r.source_logs ?? []).map((s) => (
                      <li key={s.sourceId} className={s.status === "error" ? "text-bad" : s.status === "skipped" ? "text-faint" : "text-muted"}>
                        {s.sourceId}: {s.status === "ok" ? `${s.fetched} recibidas → ${s.kept} conservadas (${s.ms} ms)` : s.error}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="mb-1 font-medium text-muted">Descartadas (motivo)</div>
                  <ul className="space-y-0.5 text-muted">
                    {Object.entries(r.rejected ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => (
                      <li key={k}>{v} · {k}</li>
                    ))}
                  </ul>
                </div>
                {!!r.errors?.length && (
                  <div className="md:col-span-2">
                    <div className="mb-1 font-medium text-bad">Errores</div>
                    <ul className="space-y-0.5 text-bad/90">
                      {r.errors.map((e, i) => (
                        <li key={i}>{e.stage}: {e.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          ))}
          {!runs?.length && <div className="card p-6 text-sm text-muted">Sin ejecuciones registradas.</div>}
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-semibold">Cambios en ofertas</h2>
          <ul className="space-y-2 text-xs">
            {(changes ?? []).map((c, i) => {
              const off = c.offers as unknown as { id: string; title: string; company_name: string | null } | null;
              return (
                <li key={i} className="text-muted">
                  <span className="text-faint">{fmtDate(c.changed_at, true)}</span> · <b className="text-fg/80">{c.event}</b>{" "}
                  {off && <Link href={`/ofertas/${off.id}`} className="hover:text-accent">{off.title}</Link>}
                  {c.field ? ` — ${c.field}: ${c.old_value ?? "—"} → ${c.new_value ?? "—"}` : c.new_value ? ` — ${c.new_value}` : ""}
                </li>
              );
            })}
            {!changes?.length && <li className="text-muted">Sin cambios todavía.</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
