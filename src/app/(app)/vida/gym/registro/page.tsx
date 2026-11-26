import { deleteGymLog } from "@/app/gym-actions";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { GymForm } from "@/components/GymForm";

export const dynamic = "force-dynamic";

export default async function GymRegistro() {
  const { sb } = await requireUser();
  const { data } = await sb.from("gym_logs").select("id, logged_on, exercise, sets, reps, weight_kg, notes").order("logged_on", { ascending: false }).order("created_at", { ascending: false }).limit(300);
  const byDay = new Map<string, NonNullable<typeof data>>();
  for (const r of data ?? []) byDay.set(r.logged_on, [...(byDay.get(r.logged_on) ?? []), r]);
  return (
    <>
      <PageHeader title="Registro rápido" desc="Anota un ejercicio suelto. Para planificar y entrenar con rutinas usa las pestañas de arriba." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1"><GymForm /></div>
        <div className="space-y-3 lg:col-span-2">
          {!byDay.size && <p className="card p-6 text-sm text-muted">Todavía no hay entrenamientos anotados.</p>}
          {[...byDay.entries()].map(([day, rows]) => (
            <section key={day} className="card p-5">
              <h2 className="mb-2 text-sm font-semibold">{new Date(day).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</h2>
              <ul className="divide-y divide-line text-sm">
                {rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 py-2">
                    <span className="flex-1 font-medium">{r.exercise}</span>
                    <span className="tabular-nums text-muted">{r.sets ?? "–"} × {r.reps ?? "–"}{r.weight_kg != null ? ` · ${Number(r.weight_kg)} kg` : ""}</span>
                    <form action={deleteGymLog.bind(null, r.id)}><button className="text-xs text-bad underline">Borrar</button></form>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
