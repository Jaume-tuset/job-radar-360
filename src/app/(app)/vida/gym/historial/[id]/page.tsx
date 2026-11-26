import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { loadCompletedSessions } from "@/lib/gym/load";
import { compareSessions, sessionVolume, type StatSession } from "@/lib/gym/stats";
import { MUSCLE_LABEL } from "@/lib/gym/catalog";

export const dynamic = "force-dynamic";

const minutes = (s: number) => `${Math.round(s / 60)} min`;

function SessionTable({ s }: { s: StatSession }) {
  return (
    <div className="space-y-4">
      {s.exercises.map((e) => (
        <section key={e.name} className="card p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-semibold">{e.name}</h3>
            <span className="text-xs text-faint">{MUSCLE_LABEL[e.muscle as keyof typeof MUSCLE_LABEL] ?? e.muscle}</span>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-faint">
                <tr><th className="py-1">Serie</th><th className="text-right">Kg</th><th className="text-right">Reps</th><th className="text-right">RIR</th><th className="text-right">Estado</th></tr>
              </thead>
              <tbody>
                {e.sets.map((x, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="py-1.5 tabular-nums">{i + 1}</td>
                    <td className="text-right tabular-nums">{x.weightKg ?? "–"}</td>
                    <td className="text-right tabular-nums">{x.reps ?? "–"}</td>
                    <td className="text-right tabular-nums">{x.rir ?? "–"}</td>
                    <td className="text-right text-xs">{x.completed ? <span className="text-good">hecha</span> : <span className="text-faint">no hecha</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

export default async function DetalleSesion({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ vs?: string }> }) {
  const { id } = await params;
  const { vs } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sb, user } = await requireUser();
  const sessions = await loadCompletedSessions(sb, user.id);
  const s = sessions.find((x) => x.id === id);
  if (!s) notFound();
  const other = vs ? sessions.find((x) => x.id === vs) : undefined;

  return (
    <>
      <div className="mb-2 text-xs text-faint"><Link href="/vida/gym/historial" className="underline">← Historial</Link></div>
      <PageHeader title={s.name} desc={`${new Date(s.startedAt).toLocaleDateString("es-ES", { dateStyle: "full" })} · ${new Date(s.startedAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card p-4"><div className="text-xs text-faint">Duración</div><div className="mt-1 text-lg font-semibold">{minutes(s.durationSeconds)}</div></div>
        <div className="card p-4"><div className="text-xs text-faint">Volumen total</div><div className="mt-1 text-lg font-semibold tabular-nums">{Math.round(sessionVolume(s)).toLocaleString("es-ES")} kg</div></div>
        <div className="card p-4"><div className="text-xs text-faint">Ejercicios</div><div className="mt-1 text-lg font-semibold">{s.exercises.length}</div></div>
        <div className="card p-4"><div className="text-xs text-faint">Series hechas</div><div className="mt-1 text-lg font-semibold">{s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.completed).length, 0)}</div></div>
      </div>

      <section className="card mt-4 p-4">
        <h2 className="text-sm font-semibold">Comparar con otra sesión</h2>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {sessions.filter((x) => x.id !== id).slice(0, 12).map((x) => (
            <Link key={x.id} href={`/vida/gym/historial/${id}?vs=${x.id}`} className={`rounded-full border px-3 py-1 transition-colors ${vs === x.id ? "border-accent text-accent" : "border-line text-muted hover:text-fg"}`}>
              {new Date(x.startedAt).toLocaleDateString("es-ES", { day: "numeric", month: "short" })} · {x.name}
            </Link>
          ))}
        </div>
        {other && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-faint">
                <tr><th className="py-1">Ejercicio</th><th className="text-right">Mejor peso</th><th className="text-right">1RM est.</th><th className="text-right">Volumen</th></tr>
              </thead>
              <tbody>
                {compareSessions(s, other).map((c) => (
                  <tr key={c.name} className="border-t border-line">
                    <td className="py-1.5">{c.name}</td>
                    <td className="text-right tabular-nums">{c.a?.maxWeight ?? "–"} → {c.b?.maxWeight ?? "–"}</td>
                    <td className="text-right tabular-nums">{c.a?.e1rm ?? "–"} → {c.b?.e1rm ?? "–"}</td>
                    <td className="text-right tabular-nums">{c.a?.volume ?? "–"} → {c.b?.volume ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-faint">Izquierda: esta sesión. Derecha: la sesión elegida ({other.name}, {new Date(other.startedAt).toLocaleDateString("es-ES")}).</p>
          </div>
        )}
      </section>

      <div className="mt-4">
        <SessionTable s={s} />
      </div>
    </>
  );
}
