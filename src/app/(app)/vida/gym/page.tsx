import Link from "next/link";
import { BarChart, LineChart } from "@/components/gym/Charts";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { loadCompletedSessions } from "@/lib/gym/load";
import { exerciseHistory, exerciseIndex, overview, sessionVolume, weeklyActivity } from "@/lib/gym/stats";
import { MUSCLE_LABEL } from "@/lib/gym/catalog";

export const dynamic = "force-dynamic";

const minutes = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.round(s / 60)} min`);
const kg = (n: number) => `${Math.round(n).toLocaleString("es-ES")} kg`;

export default async function GymDashboard() {
  const { sb, user } = await requireUser();
  const today = new Date().toISOString().slice(0, 10);
  const [sessions, { data: nextPlan }, { data: records }] = await Promise.all([
    loadCompletedSessions(sb, user.id),
    sb.from("planned_sessions").select("label, planned_on").eq("user_id", user.id).eq("status", "pending").is("session_id", null).gte("planned_on", today).order("planned_on").limit(1),
    sb.from("personal_records").select("exercise_name, kind, value, weight_kg, reps, achieved_on").eq("user_id", user.id).order("achieved_on", { ascending: false }).order("created_at", { ascending: false }).limit(6),
  ]);

  const o = overview(sessions);
  const activity = weeklyActivity(sessions, 8).map((w) => ({ label: w.week.slice(5).replace("-", "/"), value: w.sessions }));
  const top = exerciseIndex(sessions)[0];
  const strength = top ? exerciseHistory(sessions, top.name).slice(-12).map((p) => ({ label: p.date.slice(5).replace("-", "/"), value: p.e1rm })) : [];
  const next = nextPlan?.[0];

  const cards: { label: string; value: string; hint?: string }[] = [
    { label: "Entrenos esta semana", value: String(o.sessions) },
    { label: "Tiempo esta semana", value: minutes(o.seconds) },
    { label: "Ejercicios esta semana", value: String(o.exercises) },
    { label: "Series esta semana", value: String(o.sets) },
    { label: "Volumen esta semana", value: kg(o.volume), hint: "peso × repeticiones" },
    { label: "Racha", value: `${o.streakWeeks} ${o.streakWeeks === 1 ? "semana" : "semanas"}`, hint: "semanas seguidas con entreno" },
  ];

  return (
    <>
      <PageHeader title="Gimnasio" desc="Tu resumen con los entrenamientos que has guardado. Nada de esto es de ejemplo: si no hay datos, aparece vacío.">
        <Link href="/api/gym/export" className="btn text-xs">Exportar mis datos (JSON)</Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {cards.map((c) => (
          <div key={c.label} className="card p-4 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="text-xs text-faint">{c.label}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums">{c.value}</div>
            {c.hint && <div className="mt-1 text-[11px] text-faint">{c.hint}</div>}
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="text-sm font-semibold">Próxima sesión</h2>
          {next ? (
            <p className="mt-2 text-sm"><span className="font-medium">{next.label}</span> · {new Date(next.planned_on as string).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" })}</p>
          ) : (
            <p className="mt-2 text-sm text-muted">Nada planificado. <Link href="/vida/gym/calendario" className="underline">Planifica en el calendario</Link>.</p>
          )}
          <h2 className="mt-5 text-sm font-semibold">Último entrenamiento</h2>
          {o.lastSession ? (
            <div className="mt-2 text-sm">
              <div className="font-medium">{o.lastSession.name}</div>
              <div className="text-xs text-muted">
                {new Date(o.lastSession.startedAt).toLocaleDateString("es-ES", { dateStyle: "medium" })} · {minutes(o.lastSession.durationSeconds)} · {kg(sessionVolume(o.lastSession))}
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">Todavía no hay entrenamientos guardados.</p>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold">Actividad semanal</h2>
          <p className="text-xs text-muted">Entrenos por semana, últimas 8</p>
          <div className="mt-3"><BarChart data={activity} ariaLabel="Entrenos por semana" unit=" entrenos" /></div>
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold">Evolución de fuerza</h2>
          <p className="text-xs text-muted">{top ? `1RM estimado · ${top.name}` : "Aparecerá cuando tengas series de 1 a 10 repeticiones"}</p>
          <div className="mt-3"><LineChart data={strength} ariaLabel="Evolución del 1RM estimado" unit=" kg" /></div>
          {top && <Link href={`/vida/gym/estadisticas?ejercicio=${encodeURIComponent(top.name)}`} className="mt-2 inline-block text-xs underline">Ver estadísticas de este ejercicio</Link>}
        </section>
      </div>

      <section className="card mt-4 p-5">
        <h2 className="text-sm font-semibold">Récords personales</h2>
        {!records?.length ? (
          <p className="mt-2 text-sm text-muted">Los récords aparecen al finalizar un entrenamiento que supere tus marcas.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {records.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium">{r.exercise_name}</span>
                <span className="text-xs text-muted">
                  {r.kind === "max_weight" ? `Peso máximo ${Number(r.value)} kg` : r.kind === "e1rm" ? `1RM estimado ${Number(r.value)} kg` : r.kind === "set_volume" ? `Volumen de serie ${Number(r.value)} kg` : `Máx. repeticiones ${Number(r.value)}`}
                  {" · "}{new Date(r.achieved_on as string).toLocaleDateString("es-ES", { dateStyle: "medium" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-6 text-xs text-faint">Grupos más trabajados: {sessions.length ? Object.entries(countMuscles(sessions)).slice(0, 4).map(([m, n]) => `${MUSCLE_LABEL[m as keyof typeof MUSCLE_LABEL] ?? m} (${n})`).join(", ") : "sin datos"}</p>
    </>
  );
}

function countMuscles(sessions: { exercises: { muscle: string; sets: { completed: boolean }[] }[] }[]) {
  const out: Record<string, number> = {};
  for (const s of sessions) for (const e of s.exercises) out[e.muscle] = (out[e.muscle] ?? 0) + e.sets.filter((x) => x.completed).length;
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
}
