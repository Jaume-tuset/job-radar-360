import Link from "next/link";
import { FeedsManager, SourceSettingsForm, type SourceInfo } from "@/components/SourcesForms";
import { PageHeader, fmtDate } from "@/components/ui";
import { mergePreferences } from "@/lib/profile";
import { SOURCES, isConfigured } from "@/lib/sources";
import { supabaseServer } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Portales sin API autorizada: se consultan a mano y la oferta se pega en "Añadir oferta manual". */
const MANUAL_PORTALS: { name: string; url: string; note: string }[] = [
  { name: "Job Today", url: "https://jobtoday.com/es", note: "Hostelería y comercio. Sin API pública: copia el enlace de la oferta." },
  { name: "LinkedIn Empleos", url: "https://www.linkedin.com/jobs/search/?keywords=desarrollador%20web&location=Valencia", note: "Sin API para particulares." },
  { name: "Indeed", url: "https://es.indeed.com/jobs?q=desarrollador+web&l=Valencia", note: "Su API de búsqueda ya no está abierta." },
  { name: "Tecnoempleo", url: "https://www.tecnoempleo.com/ofertas-trabajo/valencia", note: "Portal tecnológico español." },
  { name: "InfoJobs (web)", url: "https://www.infojobs.net/ofertas-trabajo/valencia", note: "Automático si añades la clave de InfoJobs." },
  { name: "LABORA", url: "https://labora.gva.es/es/", note: "Servicio público valenciano de empleo." },
  { name: "Empléate / SEPE", url: "https://www.empleate.gob.es/empleo/", note: "Portal público estatal." },
  { name: "Welcome to the Jungle", url: "https://www.welcometothejungle.com/es/jobs?query=developer", note: "Startups y tecnológicas." },
  { name: "Punt Labora (figuración)", url: "https://puntlabora.gva.es/", note: "Castings: LABORA publica ofertas de figuración de productoras valencianas." },
  { name: "Les Arts — castings", url: "https://www.lesarts.com/", note: "Castings: figuración para óperas en València (sección Castings/Audiciones)." },
  { name: "etalenta", url: "https://www.etalenta.eu/es/", note: "Castings: plataforma sin ánimo de lucro con convocatorias de extras." },
  { name: "Agencias de casting (Madrid Film Office)", url: "https://madridfilmoffice.com/en/business_category/casting/", note: "Castings: directorio de agencias; muchas tienen base de datos de figurantes." },
];

export default async function Sources() {
  const sb = await supabaseServer();
  const [{ data: p }, { data: rows }, { data: run }] = await Promise.all([
    sb.from("preferences").select("data").maybeSingle(),
    sb.from("sources").select("id, last_ok_at, last_error"),
    sb.from("runs").select("started_at, source_logs").neq("status", "running").order("started_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const prefs = mergePreferences(p?.data as Partial<Preferences> | null);
  const logs = (run?.source_logs ?? []) as { sourceId: string; status: string; fetched: number; kept: number; error?: string }[];
  const sources: SourceInfo[] = SOURCES.map((s) => {
    const r = rows?.find((x) => x.id === s.id);
    return {
      id: s.id,
      name: s.name,
      scope: s.scope,
      terms: s.terms,
      env: s.env,
      signupUrl: s.signupUrl,
      configured: isConfigured(s),
      lastOkAt: r?.last_ok_at ?? null,
      lastError: r?.last_error ?? null,
      lastRun: logs.find((l) => l.sourceId === s.id),
    };
  });
  const active = sources.filter((s) => s.configured && prefs.sourcesEnabled.includes(s.id) && s.id !== "rss");

  return (
    <>
      <PageHeader
        title="Fuentes"
        desc={`Dónde busca el radar cada día a las 15:00. Ahora mismo: ${active.map((s) => s.name).join(", ") || "ninguna"}${prefs.customFeeds.filter((f) => f.enabled).length ? ` + ${prefs.customFeeds.filter((f) => f.enabled).length} feed(s) RSS` : ""}.${run ? ` Última búsqueda: ${fmtDate(run.started_at, true)}.` : ""}`}
      />
      <div className="space-y-5">
        <SourceSettingsForm prefs={prefs} sources={sources} />
        <FeedsManager feeds={prefs.customFeeds} />
        <section className="card p-5">
          <h2 className="mb-1 text-sm font-semibold">Portales sin acceso automático</h2>
          <p className="mb-3 text-xs text-muted">
            Estos portales no ofrecen una API que permita automatizar la búsqueda, y el radar no rastrea webs saltándose sus condiciones. Ábrelos, y cuando veas una oferta que te interese pégala en{" "}
            <Link href="/ofertas/nueva" className="text-accent underline">Añadir oferta manual</Link>: se puntúa igual que las demás y entra en el seguimiento.
          </p>
          <div className="grid gap-2 md:grid-cols-2">
            {MANUAL_PORTALS.map((m) => (
              <a key={m.name} href={m.url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-line p-3 text-sm transition hover:border-accent/60">
                <span className="font-medium">{m.name} ↗</span>
                <span className="block text-xs text-muted">{m.note}</span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
