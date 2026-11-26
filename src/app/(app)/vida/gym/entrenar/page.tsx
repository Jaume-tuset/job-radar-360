import Link from "next/link";
import { StartWorkout } from "@/components/gym/StartWorkout";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Entrenar() {
  const { sb, user } = await requireUser();
  const [{ data: active }, { data: days }, { data: recent }] = await Promise.all([
    sb.from("workout_sessions").select("id, name, started_at").eq("user_id", user.id).eq("status", "in_progress").limit(1),
    sb
      .from("routine_days")
      .select("id, name, position, routines!inner(id, name, archived)")
      .eq("user_id", user.id)
      .eq("routines.archived", false)
      .order("name"),
    sb.from("workout_sessions").select("id, name, started_at, ended_at").eq("user_id", user.id).eq("status", "completed").order("started_at", { ascending: false }).limit(5),
  ]);
  const current = active?.[0];
  const dayList = (days ?? []).map((d) => {
    const r = d.routines as unknown as { id: string; name: string };
    return { id: d.id as string, label: `${r.name} · ${d.name}` };
  });

  return (
    <>
      <PageHeader title="Entrenar" desc="Empieza un día de tu rutina o un entrenamiento libre. Lo que registres se guarda al momento." />

      {current ? (
        <Link href={`/vida/gym/entrenar/${current.id}`} className="card mb-5 block border-accent/40 p-5 transition-colors hover:bg-panel-2">
          <div className="text-xs text-accent">Entrenamiento en curso</div>
          <div className="mt-1 text-lg font-semibold">{current.name}</div>
          <div className="text-xs text-muted">Iniciado el {new Date(current.started_at as string).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" })} · Pulsa para continuar</div>
        </Link>
      ) : (
        <StartWorkout dayOptions={dayList} />
      )}

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold">Últimos entrenamientos</h2>
        {!recent?.length ? (
          <p className="card p-5 text-sm text-muted">Todavía no has terminado ningún entrenamiento.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line text-sm">
            {recent.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-2 p-3">
                <span className="font-medium">{s.name}</span>
                <span className="text-xs text-muted">{new Date(s.started_at as string).toLocaleDateString("es-ES", { dateStyle: "medium" })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
