import Link from "next/link";
import { BarChart, LineChart } from "@/components/gym/Charts";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { loadCompletedSessions } from "@/lib/gym/load";
import { exerciseHistory, exerciseIndex } from "@/lib/gym/stats";
import { suggestProgression, weekKey, type SetResult } from "@/lib/gym/metrics";
import { monthShort } from "@/lib/gym/format";

export const dynamic = "force-dynamic";

const month = (d: string) => d.slice(0, 7);

export default async function Estadisticas({ searchParams }: { searchParams: Promise<{ ejercicio?: string }> }) {
  const { ejercicio } = await searchParams;
  const { sb, user } = await requireUser();
  const sessions = await loadCompletedSessions(sb, user.id);
  const index = exerciseIndex(sessions);
  const selected = ejercicio && index.some((x) => x.name === ejercicio) ? ejercicio : index[0]?.name;

  if (!selected) {
    return (
      <>
        <PageHeader title="Estadísticas" desc="Aparecerán cuando termines tu primer entrenamiento." />
        <p className="card p-6 text-sm text-muted">Sin datos todavía. Inicia un entrenamiento en Entrenar y finalízalo para ver tu progreso.</p>
      </>
    );
  }

  const points = exerciseHistory(sessions, selected);
  const last = points[points.length - 1];
  const weekly = new Map<string, number>();
  const monthly = new Map<string, number>();
  for (const p of points) {
    weekly.set(weekKey(p.date), (weekly.get(weekKey(p.date)) ?? 0) + p.volume);
    monthly.set(month(p.date), (monthly.get(month(p.date)) ?? 0) + p.volume);
  }

  // Objetivos de la última vez que se hizo este ejercicio (así la sugerencia respeta el rango y el RIR configurados).
  const { data: target } = await sb
    .from("workout_exercises")
    .select("target_sets, target_reps_min, target_reps_max, target_rir, workout_sessions!inner(status, started_at)")
    .eq("user_id", user.id)
    .eq("exercise_name", selected)
    .eq("workout_sessions.status", "completed")
    .order("workout_sessions(started_at)", { ascending: false })
    .limit(1);
  const t = target?.[0];
  const lastSets: SetResult[] = last ? last.sets.map((s) => ({ weightKg: s.weightKg, reps: s.reps, rir: s.rir, completed: true })) : [];
  const advice =
    t && t.target_reps_min != null && t.target_reps_max != null
      ? suggestProgression(lastSets, {
          repsMin: Number(t.target_reps_min),
          repsMax: Number(t.target_reps_max),
          targetRir: t.target_rir == null ? null : Number(t.target_rir),
          targetSets: Number(t.target_sets ?? lastSets.length),
        })
      : null;

  const records = {
    maxWeight: points.reduce((m, p) => Math.max(m, p.maxWeight ?? 0), 0),
    e1rm: points.reduce((m, p) => Math.max(m, p.e1rm ?? 0), 0),
    volume: points.reduce((m, p) => Math.max(m, p.volume), 0),
  };

  return (
    <>
      <PageHeader title="Estadísticas" desc="Evolución por ejercicio con los datos de tus entrenamientos guardados." />

      <form className="mb-4 flex flex-wrap items-center gap-2" action="/vida/gym/estadisticas">
        <label className="text-xs text-muted" htmlFor="ej">Ejercicio</label>
        <select id="ej" name="ejercicio" defaultValue={selected} className="input w-auto min-w-[16rem]">
          {index.map((x) => <option key={x.name} value={x.name}>{x.name} ({x.count})</option>)}
        </select>
        <button className="btn text-xs">Ver</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4"><div className="text-xs text-faint">Peso máximo</div><div className="mt-1 text-xl font-semibold tabular-nums">{records.maxWeight} kg</div></div>
        <div className="card p-4"><div className="text-xs text-faint">1RM estimado (máx.)</div><div className="mt-1 text-xl font-semibold tabular-nums">{records.e1rm ? `${records.e1rm.toFixed(1)} kg` : "—"}</div><div className="mt-1 text-[11px] text-faint">Fórmula de Epley, solo series de 1 a 10 reps</div></div>
        <div className="card p-4"><div className="text-xs text-faint">Volumen máx. (sesión)</div><div className="mt-1 text-xl font-semibold tabular-nums">{Math.round(records.volume)} kg</div></div>
        <div className="card p-4"><div className="text-xs text-faint">Sesiones con este ejercicio</div><div className="mt-1 text-xl font-semibold">{points.length}</div></div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-sm font-semibold">1RM estimado por sesión</h2>
          <div className="mt-3"><LineChart data={points.map((p) => ({ label: p.date.slice(5).replace("-", "/"), value: p.e1rm }))} ariaLabel="1RM estimado por sesión" unit=" kg" /></div>
        </section>
        <section className="card p-5">
          <h2 className="text-sm font-semibold">Peso máximo por sesión</h2>
          <div className="mt-3"><LineChart data={points.map((p) => ({ label: p.date.slice(5).replace("-", "/"), value: p.maxWeight }))} ariaLabel="Peso máximo por sesión" unit=" kg" /></div>
        </section>
        <section className="card p-5">
          <h2 className="text-sm font-semibold">Volumen semanal</h2>
          <div className="mt-3"><BarChart data={[...weekly.entries()].slice(-12).map(([w, v]) => ({ label: w.slice(5).replace("-", "/"), value: Math.round(v) }))} ariaLabel="Volumen semanal" unit=" kg" /></div>
        </section>
        <section className="card p-5">
          <h2 className="text-sm font-semibold">Volumen mensual</h2>
          <div className="mt-3"><BarChart data={[...monthly.entries()].slice(-12).map(([m, v]) => ({ label: monthShort(m), value: Math.round(v) }))} ariaLabel="Volumen mensual" unit=" kg" /></div>
        </section>
      </div>

      <section className="card mt-4 p-5">
        <h2 className="text-sm font-semibold">Sugerencia de progresión</h2>
        {advice ? (
          <p className="mt-2 text-sm">
            <span className={advice.kind === "increase" ? "text-good" : advice.kind === "reduce" ? "text-bad" : "text-muted"}>
              {advice.kind === "increase" ? "Puedes valorar subir carga. " : advice.kind === "reduce" ? "Conviene bajar carga. " : advice.kind === "hold" ? "Mantén la carga. " : ""}
            </span>
            {advice.reason}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">Sin objetivos de repeticiones en la última sesión de este ejercicio, así que no hay sugerencia.</p>
        )}
        <p className="mt-2 text-xs text-faint">Es solo una sugerencia basada en lo que hiciste. No cambia tus cargas ni tu rutina.</p>
      </section>

      <section className="card mt-4 p-5">
        <h2 className="mb-2 text-sm font-semibold">Historial del ejercicio</h2>
        <ul className="divide-y divide-line text-sm">
          {[...points].reverse().slice(0, 20).map((p) => (
            <li key={p.sessionId} className="flex flex-wrap justify-between gap-2 py-2">
              <Link href={`/vida/gym/historial/${p.sessionId}`} className="hover:text-accent">{new Date(p.date).toLocaleDateString("es-ES", { dateStyle: "medium" })}</Link>
              <span className="text-xs text-muted tabular-nums">
                {p.sets.map((s) => `${s.weightKg ?? "–"}×${s.reps ?? "–"}${s.rir != null ? `@${s.rir}` : ""}`).join("  ")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
