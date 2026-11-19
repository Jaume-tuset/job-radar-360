import Link from "next/link";
import { GoalForm } from "@/components/GoalForm";
import { PageHeader } from "@/components/ui";
import { AREAS } from "@/lib/goal-routes";
import { AVAILABILITY, mergePreferences } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Objetivos() {
  const sb = await supabaseServer();
  const active = () => sb.from("offers").select("id", { count: "exact", head: true }).in("status", ["activa", "no_verificada"]);
  const [prefsRow, applied, goals, steps] = await Promise.all([
    sb.from("preferences").select("data").maybeSingle(),
    sb.from("user_offers").select("offer_id", { count: "exact", head: true }).in("status", ["enviada", "entrevista", "contratado"]),
    sb.from("goals").select("id, title, area, target, deadline, status, updated_at").order("created_at", { ascending: false }),
    sb.from("goal_steps").select("goal_id, done"),
  ]);
  const prefs = mergePreferences(prefsRow.data?.data as Partial<Preferences> | null);
  const aOk = await active().eq("track", "principal").eq("salary_is_estimate", false).gte("salary_annual_max", prefs.minSalaryAnnual);
  const comp = await sb.from("offers").select("salary_annual_max").in("status", ["activa", "no_verificada"]).eq("track", "complementario").not("salary_annual_max", "is", null).limit(300);
  const bOk = (comp.data ?? []).filter((o) => ((o.salary_annual_max ?? 0) / 1760) * AVAILABILITY.realisticExtraHoursMonth >= prefs.minMonthlyExtra).length;
  const areaLabel = (id: string) => AREAS.find((a) => a.id === id)?.label ?? id;

  return (
    <>
      <PageHeader title="Objetivos" desc="Lo que quieres conseguir, con su ruta de pasos. Los objetivos A y B se cambian en Configuración.">
        <Link href="/configuracion" className="btn">Editar objetivos A y B</Link>
      </PageHeader>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <section className="card p-5">
          <div className="text-xs text-faint">A · Cambio de empleo</div>
          <div className="mt-1 text-lg font-semibold">{prefs.minSalaryAnnual.toLocaleString("es-ES")} € brutos/año</div>
          <div className="mt-3 text-sm text-muted">
            <div>{aOk.count ?? 0} ofertas activas llegan a ese salario</div>
            <div>{applied.count ?? 0} candidaturas en curso</div>
          </div>
        </section>
        <section className="card p-5">
          <div className="text-xs text-faint">B · Ingreso extra</div>
          <div className="mt-1 text-lg font-semibold">{prefs.minMonthlyExtra.toLocaleString("es-ES")} € brutos/mes</div>
          <div className="mt-3 text-sm text-muted">
            <div>{bOk} ofertas complementarias llegan a ese ingreso con {AVAILABILITY.realisticExtraHoursMonth} h/mes</div>
          </div>
        </section>
        <section className="card p-5">
          <div className="text-xs text-faint">Ahorro</div>
          <div className="mt-1 text-lg font-semibold">Pendiente</div>
          <div className="mt-3 text-sm text-muted">Se calculará con tus extractos cuando los subas en Finanzas.</div>
        </section>
      </div>

      <div className="mb-6">
        <GoalForm />
      </div>

      <h2 className="mb-3 text-base font-semibold">Mis objetivos</h2>
      {!goals.data?.length ? (
        <p className="card p-6 text-sm text-muted">Todavía no tienes objetivos. Crea el primero arriba.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {goals.data.map((g) => {
            const mine = (steps.data ?? []).filter((s) => s.goal_id === g.id);
            const done = mine.filter((s) => s.done).length;
            const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;
            return (
              <li key={g.id}>
                <Link href={`/objetivos/${g.id}`} className="card block p-5 transition hover:border-accent/50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-faint">{areaLabel(g.area)}</span>
                    {g.status === "completado" ? <span className="chip text-good">completado</span> : <span className="chip">activo</span>}
                  </div>
                  <div className="mt-1 font-semibold">{g.title}</div>
                  {g.target && <div className="text-sm text-muted">Meta: {g.target}</div>}
                  <div className="mt-3 h-1.5 rounded bg-panel-2"><div className="h-1.5 rounded bg-accent" style={{ width: `${pct}%` }} /></div>
                  <div className="mt-1 text-xs text-muted">{done} de {mine.length} pasos · {pct} %{g.deadline ? ` · plazo ${new Date(g.deadline).toLocaleDateString("es-ES")}` : ""}</div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
