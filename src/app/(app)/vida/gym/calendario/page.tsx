import Link from "next/link";
import { PlanPanel, type PlanItem } from "@/components/gym/PlanPanel";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { monthTitle } from "@/lib/gym/format";
import { loadCompletedSessions } from "@/lib/gym/load";
import { shiftWeek } from "@/lib/gym/stats";
import { weekKey } from "@/lib/gym/metrics";

export const dynamic = "force-dynamic";

const pad = (n: number) => String(n).padStart(2, "0");

export default async function Calendario({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const { sb, user } = await requireUser();
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const month = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);

  const [{ data: planned, error: pErr }, { data: days }, sessions] = await Promise.all([
    sb.from("planned_sessions").select("id, label, planned_on, routine_day_id, status, session_id").eq("user_id", user.id).order("planned_on").limit(1000),
    sb.from("routine_days").select("id, name, routines!inner(name, archived)").eq("user_id", user.id).eq("routines.archived", false).order("name"),
    loadCompletedSessions(sb, user.id, 300),
  ]);
  if (pErr) return <p className="card p-6 text-sm text-bad">No se pudo cargar el calendario: {pErr.message}</p>;

  const doneSessions = new Set(sessions.map((s) => s.id));
  const items: PlanItem[] = (planned ?? []).map((p) => ({
    id: p.id as string,
    label: p.label as string,
    planned_on: p.planned_on as string,
    routine_day_id: (p.routine_day_id as string | null) ?? null,
    status: p.status as "pending" | "skipped",
    session_id: (p.session_id as string | null) ?? null,
    done: !!p.session_id && doneSessions.has(p.session_id as string),
  }));
  const dayOptions = (days ?? []).map((d) => ({ id: d.id as string, label: `${(d.routines as unknown as { name: string }).name} · ${d.name}` }));

  // Cumplimiento de la semana en curso: planificadas (sin saltadas) frente a realizadas.
  const thisWeek = weekKey(today);
  const weekItems = items.filter((i) => i.status === "pending" || i.done).filter((i) => weekKey(i.planned_on) === thisWeek);
  const weekDone = weekItems.filter((i) => i.done).length;
  const pct = weekItems.length ? Math.round((weekDone / weekItems.length) * 100) : null;

  const first = new Date(y, m - 1, 1);
  const days2 = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const byDay = new Map<string, { total: number; done: number }>();
  for (const i of items) {
    if (i.status === "skipped" && !i.done) continue;
    const cur = byDay.get(i.planned_on) ?? { total: 0, done: 0 };
    cur.total++;
    if (i.done) cur.done++;
    byDay.set(i.planned_on, cur);
  }
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  const next = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;

  return (
    <>
      <PageHeader title="Calendario" desc="Asigna tus días de rutina a fechas, reprográmalos y mira cuánto cumples cada semana." />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <Link href={`/vida/gym/calendario?mes=${prev}`} className="btn px-3 py-1 text-xs">←</Link>
            <h2 className="text-sm font-semibold">{monthTitle(y, m)}</h2>
            <Link href={`/vida/gym/calendario?mes=${next}`} className="btn px-3 py-1 text-xs">→</Link>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-faint">{["L", "M", "X", "J", "V", "S", "D"].map((d) => <div key={d}>{d}</div>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: lead }).map((_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: days2 }).map((_, i) => {
              const key = `${month}-${pad(i + 1)}`;
              const c = byDay.get(key);
              const isPast = key < today;
              const tone = !c ? "bg-panel-2 text-faint" : c.done === c.total ? "bg-good/25 text-good" : isPast ? "bg-bad/20 text-bad" : "bg-accent/20 text-accent";
              return (
                <div key={key} title={c ? `${c.done}/${c.total} hechas` : undefined} className={`flex aspect-square flex-col items-center justify-center rounded-lg text-xs tabular-nums transition-colors ${tone} ${key === today ? "ring-1 ring-accent" : ""}`}>
                  <span>{i + 1}</span>
                  {c && <span className="text-[9px] opacity-80">{c.done}/{c.total}</span>}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-faint">Verde: hecho · azul: pendiente · rojo: atrasado.</p>
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold">Esta semana</h2>
          {pct == null ? (
            <p className="mt-2 text-sm text-muted">No tienes sesiones planificadas esta semana.</p>
          ) : (
            <>
              <div className="mt-2 text-3xl font-semibold tabular-nums">{pct} %</div>
              <div className="mt-1 text-xs text-muted">{weekDone} de {weekItems.length} sesiones hechas</div>
              <div className="mt-3 h-2 overflow-hidden rounded bg-panel-2"><div className="h-2 rounded bg-good transition-all duration-500" style={{ width: `${pct}%` }} /></div>
            </>
          )}
          <p className="mt-3 text-[11px] text-faint">Semana del {shiftWeek(thisWeek, 0)} · las sesiones saltadas no cuentan.</p>
        </section>
      </div>

      <div className="mt-4">
        <PlanPanel dayOptions={dayOptions} items={items} today={today} />
      </div>
    </>
  );
}
