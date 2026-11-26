import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { monthTitle } from "@/lib/gym/format";
import { loadCompletedSessions } from "@/lib/gym/load";
import { sessionVolume } from "@/lib/gym/stats";

export const dynamic = "force-dynamic";

const pad = (n: number) => String(n).padStart(2, "0");
const minutes = (s: number) => `${Math.round(s / 60)} min`;

export default async function Historial({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const { sb, user } = await requireUser();
  const sessions = await loadCompletedSessions(sb, user.id);

  const now = new Date();
  const month = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const days = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // lunes primero
  const byDay = new Map<string, number>();
  for (const s of sessions) {
    const d = s.startedAt.slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) + 1);
  }
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  const next = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
  const monthSessions = sessions.filter((s) => s.startedAt.startsWith(month));

  return (
    <>
      <PageHeader title="Historial" desc="Calendario de entrenos y sesiones anteriores. Pulsa una sesión para ver sus series.">
        <Link href="/api/gym/export" className="btn text-xs">Exportar (JSON)</Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <Link href={`/vida/gym/historial?mes=${prev}`} className="btn px-3 py-1 text-xs">←</Link>
            <h2 className="text-sm font-semibold">{monthTitle(y, m)}</h2>
            <Link href={`/vida/gym/historial?mes=${next}`} className="btn px-3 py-1 text-xs">→</Link>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-faint">
            {["L", "M", "X", "J", "V", "S", "D"].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: lead }).map((_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: days }).map((_, i) => {
              const key = `${month}-${pad(i + 1)}`;
              const n = byDay.get(key) ?? 0;
              return (
                <div
                  key={key}
                  title={n ? `${n} entreno${n > 1 ? "s" : ""}` : undefined}
                  className={`flex aspect-square items-center justify-center rounded-lg text-xs tabular-nums transition-colors ${n ? "bg-good/25 font-semibold text-good" : "bg-panel-2 text-faint"}`}
                >
                  {i + 1}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">{monthSessions.length} entrenos este mes</p>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Sesiones de este mes</h2>
          {monthSessions.length === 0 ? (
            <p className="text-sm text-muted">Sin entrenos en este mes.</p>
          ) : (
            <ul className="divide-y divide-line">
              {monthSessions.map((s) => (
                <li key={s.id}>
                  <Link href={`/vida/gym/historial/${s.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 transition-colors hover:text-accent">
                    <span className="font-medium">{s.name}</span>
                    <span className="text-xs text-muted">
                      {new Date(s.startedAt).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" })} · {minutes(s.durationSeconds)} · {Math.round(sessionVolume(s)).toLocaleString("es-ES")} kg
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
