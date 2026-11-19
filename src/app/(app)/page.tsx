import Link from "next/link";
import { RunButton } from "@/components/RunButton";
import { PageHeader, relDays } from "@/components/ui";
import { mergePreferences } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Date().toLocaleString("es-ES", { hour: "2-digit", hour12: false, timeZone: "Europe/Madrid" }));
  return h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
}

function Block({ href, title, children }: { href: string; title: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="card block p-5 transition hover:border-accent/50">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-xs text-accent">Abrir →</span>
      </div>
      <div className="space-y-1 text-sm text-muted">{children}</div>
    </Link>
  );
}

export default async function Inicio() {
  const sb = await supabaseServer();
  const active = () => sb.from("offers").select("id", { count: "exact", head: true }).in("status", ["activa", "no_verificada"]);
  const [act, high, unread, applied, lastRunRes, prefsRow] = await Promise.all([
    active(),
    active().gte("score_total", 80),
    sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    sb.from("user_offers").select("offer_id", { count: "exact", head: true }).in("status", ["enviada", "entrevista", "contratado"]),
    sb.from("runs").select("status, started_at").neq("status", "running").order("started_at", { ascending: false }).limit(1).maybeSingle(),
    sb.from("preferences").select("data").maybeSingle(),
  ]);
  const lastRun = lastRunRes.data;
  const prefs = mergePreferences(prefsRow.data?.data as Partial<Preferences> | null);
  const today = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });

  return (
    <>
      <PageHeader title={`${greeting()}, Jaume`} desc={`Resumen de tu sistema · ${today}`}>
        <RunButton />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Block href="/trabajo" title="Trabajo">
          <div>{act.count ?? 0} ofertas activas · {high.count ?? 0} con compatibilidad ≥ 80 %</div>
          <div>{applied.count ?? 0} candidaturas en curso</div>
          <div className="text-faint">Próxima búsqueda: 15:00 (Madrid)</div>
        </Block>

        <Block href="/vida" title="Vida">
          <div>Correo, finanzas, nevera y redes</div>
          <div className="text-faint">Pendientes de activar: ver cada apartado</div>
        </Block>

        <Block href="/objetivos" title="Objetivos">
          <div>A · salario mínimo {prefs.minSalaryAnnual.toLocaleString("es-ES")} €/año</div>
          <div>B · ingreso extra de {prefs.minMonthlyExtra.toLocaleString("es-ES")} €/mes</div>
        </Block>

        <Block href="/sistema" title="Sistema">
          <div>{unread.count ?? 0} avisos sin leer</div>
          <div>
            Última búsqueda:{" "}
            {lastRun ? (
              <span className={lastRun.status === "ok" ? "text-good" : "text-bad"}>
                {lastRun.status} · {relDays(lastRun.started_at)}
              </span>
            ) : (
              "ninguna"
            )}
          </div>
        </Block>
      </div>
    </>
  );
}
