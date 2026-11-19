import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteGoal, setGoalStatus } from "@/app/goal-actions";
import { PageHeader, fmtDate, relDays } from "@/components/ui";
import { StepList, type StepRow } from "@/components/StepList";
import { GoalEditForm } from "@/components/GoalEditForm";
import { AREAS } from "@/lib/goal-routes";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function GoalDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gid = Number(id);
  if (!Number.isInteger(gid)) notFound();
  const sb = await supabaseServer();
  const { data: goal } = await sb.from("goals").select("*").eq("id", gid).maybeSingle();
  if (!goal) notFound();
  const { data: steps } = await sb.from("goal_steps").select("id, position, title, explanation, done, done_at").eq("goal_id", gid).order("position");
  const list = (steps ?? []) as StepRow[];
  const done = list.filter((s) => s.done).length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;
  const days = goal.deadline ? Math.ceil((new Date(goal.deadline).getTime() - Date.now()) / 86400000) : null;
  const lastDone = list.filter((s) => s.done_at).sort((a, b) => (a.done_at! < b.done_at! ? 1 : -1))[0];
  const area = AREAS.find((a) => a.id === goal.area)?.label ?? goal.area;

  return (
    <>
      <PageHeader title={goal.title} desc={`${area}${goal.target ? ` · Meta: ${goal.target}` : ""}`}>
        <Link href="/objetivos" className="btn">← Volver a objetivos</Link>
      </PageHeader>

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <div className="card p-4"><div className="text-xs text-faint">Progreso</div><div className="kpi-num">{pct} %</div><div className="mt-2 h-1.5 rounded bg-panel-2"><div className="h-1.5 rounded bg-accent" style={{ width: `${pct}%` }} /></div></div>
        <div className="card p-4"><div className="text-xs text-faint">Pasos</div><div className="kpi-num">{done}/{list.length}</div></div>
        <div className="card p-4"><div className="text-xs text-faint">Plazo</div><div className="mt-1 text-sm">{goal.deadline ? `${fmtDate(goal.deadline)} · ${days != null && days >= 0 ? `faltan ${days} días` : "vencido"}` : "Sin plazo"}</div></div>
        <div className="card p-4"><div className="text-xs text-faint">Último cambio</div><div className="mt-1 text-sm">{lastDone ? `Paso ${lastDone.position} hecho ${relDays(lastDone.done_at)}` : `Creado ${relDays(goal.created_at)}`}</div></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-1">
          <h2 className="mb-2 text-sm font-semibold">Descripción</h2>
          <p className="whitespace-pre-line text-sm text-muted">{goal.why || "Sin descripción todavía. Escribe abajo por qué lo quieres."}</p>
          <GoalEditForm id={gid} why={goal.why} target={goal.target} deadline={goal.deadline} />
          <div className="mt-4 space-y-2 text-sm">
            <div><span className="text-faint">Estado: </span>{goal.status === "completado" ? "Completado" : "Activo"}</div>
            <div><span className="text-faint">Última actualización: </span>{relDays(goal.updated_at)}</div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <form action={setGoalStatus.bind(null, gid, goal.status === "completado" ? "activo" : "completado")}>
              <button className="btn">{goal.status === "completado" ? "Reabrir" : "Marcar objetivo completado"}</button>
            </form>
            <form action={deleteGoal.bind(null, gid)}>
              <button className="btn text-bad">Borrar</button>
            </form>
          </div>
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-1 text-sm font-semibold">Ruta a seguir</h2>
          <p className="mb-4 text-xs text-muted">Marca la casilla de cada paso al completarlo. El resaltado indica por dónde te has quedado.</p>
          {list.length ? <StepList steps={list} /> : <p className="text-sm text-muted">Este objetivo no tiene pasos todavía.</p>}
        </section>
      </div>
    </>
  );
}
