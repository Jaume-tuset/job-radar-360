import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { AVAILABILITY, mergePreferences } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Objetivos() {
  const sb = await supabaseServer();
  const active = () => sb.from("offers").select("id", { count: "exact", head: true }).in("status", ["activa", "no_verificada"]);
  const [prefsRow, aMatch, applied, comp] = await Promise.all([
    sb.from("preferences").select("data").maybeSingle(),
    active().eq("track", "principal").eq("salary_is_estimate", false).gte("salary_annual_max", 0),
    sb.from("user_offers").select("offer_id", { count: "exact", head: true }).in("status", ["enviada", "entrevista", "contratado"]),
    sb.from("offers").select("salary_annual_max").in("status", ["activa", "no_verificada"]).eq("track", "complementario").not("salary_annual_max", "is", null).limit(300),
  ]);
  const prefs = mergePreferences(prefsRow.data?.data as Partial<Preferences> | null);
  const aOk = await sb.from("offers").select("id", { count: "exact", head: true }).in("status", ["activa", "no_verificada"]).eq("track", "principal").eq("salary_is_estimate", false).gte("salary_annual_max", prefs.minSalaryAnnual);
  // Ingreso extra aproximado: tarifa por hora (anual/1760) × horas realistas al mes.
  const bOk = (comp.data ?? []).filter((o) => ((o.salary_annual_max ?? 0) / 1760) * AVAILABILITY.realisticExtraHoursMonth >= prefs.minMonthlyExtra).length;

  return (
    <>
      <PageHeader title="Objetivos" desc="Lo que quieres conseguir y cómo va. Los valores se cambian en Configuración.">
        <Link href="/configuracion" className="btn">Editar objetivos</Link>
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-5">
          <div className="text-xs text-faint">A · Cambio de empleo</div>
          <div className="mt-1 text-lg font-semibold">{prefs.minSalaryAnnual.toLocaleString("es-ES")} € brutos/año</div>
          <div className="mt-3 text-sm text-muted">
            <div>{aOk.count ?? 0} ofertas activas llegan a ese salario</div>
            <div>{applied.count ?? 0} candidaturas en curso</div>
            <div>{aMatch.count ?? 0} ofertas activas con salario publicado</div>
          </div>
        </section>
        <section className="card p-5">
          <div className="text-xs text-faint">B · Ingreso extra</div>
          <div className="mt-1 text-lg font-semibold">{prefs.minMonthlyExtra.toLocaleString("es-ES")} € brutos/mes</div>
          <div className="mt-3 text-sm text-muted">
            <div>{bOk} ofertas complementarias llegan a ese ingreso con {AVAILABILITY.realisticExtraHoursMonth} h/mes</div>
            <div>Cálculo aproximado con la tarifa publicada</div>
          </div>
        </section>
        <section className="card p-5">
          <div className="text-xs text-faint">Ahorro</div>
          <div className="mt-1 text-lg font-semibold">Pendiente</div>
          <div className="mt-3 text-sm text-muted">Se calculará con tus extractos bancarios cuando actives Finanzas.</div>
        </section>
      </div>
    </>
  );
}
