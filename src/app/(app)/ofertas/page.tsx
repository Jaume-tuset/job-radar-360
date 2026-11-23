import Link from "next/link";
import { FilterBar } from "@/components/FilterBar";
import { RefreshBar } from "@/components/RefreshBar";
import { OfferList } from "@/components/OfferList";
import { Empty, PageHeader } from "@/components/ui";
import { PANELS, fetchOffers, type Filters, type Panel } from "@/lib/queries";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function OffersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const f: Filters = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]).filter(([, v]) => v !== "" && v != null));
  const panel = (f.panel && f.panel in PANELS ? f.panel : "todas") as Panel;
  delete f.panel;
  const sb = await supabaseServer();
  const [{ offers, count }, { data: lastRun }] = await Promise.all([
    fetchOffers(sb, panel, f),
    sb.from("runs").select("finished_at, started_at, status").neq("status", "running").order("started_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const p = PANELS[panel];
  return (
    <>
      <PageHeader title={panel === "todas" ? "Ofertas" : `Panel ${p.label.toLowerCase()}`} desc={p.desc}>
        <Link href="/ofertas/nueva" className="btn">
          + Añadir oferta manual
        </Link>
      </PageHeader>
      <div className="mb-3 flex gap-1 overflow-x-auto">
        {(Object.keys(PANELS) as Panel[]).map((k) => (
          <Link key={k} href={`/ofertas?panel=${k}`} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${k === panel ? "bg-panel-2 text-fg" : "text-muted hover:text-fg"}`}>
            {PANELS[k].label}
          </Link>
        ))}
      </div>
      <RefreshBar panel={panel} detectedAt={offers.map((o) => o.detected_at)} lastRunAt={lastRun?.finished_at ?? lastRun?.started_at ?? null} lastRunStatus={lastRun?.status ?? null} />
      {panel === "remoto" && (
        <div className="mb-3 flex flex-wrap gap-2 text-sm">
          <Link href="/ofertas?panel=remoto" className={`chip ${!f.tech ? "text-fg" : ""}`}>Todas las remotas</Link>
          <Link href="/ofertas?panel=remoto&tech=wordpress" className={`chip ${f.tech === "wordpress" ? "border-accent/60 text-accent" : ""}`}>Solo WordPress</Link>
        </div>
      )}
      <FilterBar panel={panel} f={f} count={count} />
      {panel === "complementario" && (
        <p className="mb-3 text-xs text-muted">
          Separado del cambio de empleo. Ingreso potencial calculado con ~40 h/mes reales (tardes laborables; jueves desde 18:30; fines de semana ocupados). Objetivo: 600 €/mes brutos.
        </p>
      )}
      {offers.length ? <OfferList offers={offers} panel={panel} /> : <Empty title="Sin resultados">Prueba a quitar filtros o ejecuta una búsqueda desde el dashboard.</Empty>}
      {count > offers.length && <p className="mt-3 text-center text-xs text-muted">Mostrando {offers.length} de {count}. Afina los filtros para ver el resto.</p>}
    </>
  );
}
