"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deletePlanned, movePlanned, planDay, setSkipped } from "@/app/gym-plan-actions";
import { startSession } from "@/app/gym-session-actions";

export interface PlanItem {
  id: string;
  label: string;
  planned_on: string;
  routine_day_id: string | null;
  status: "pending" | "skipped";
  done: boolean;
  session_id: string | null;
}

export function PlanPanel({ dayOptions, items, today }: { dayOptions: { id: string; label: string }[]; items: PlanItem[]; today: string }) {
  const router = useRouter();
  const [dayId, setDayId] = useState(dayOptions[0]?.id ?? "");
  const [on, setOn] = useState(today);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(p: Promise<{ ok: boolean; error?: string; message?: string }>, okText?: string) {
    setBusy(true);
    setMsg(null);
    const r = await p;
    setBusy(false);
    if (!r.ok) return setMsg({ error: r.error });
    setMsg({ ok: r.message ?? okText ?? "Hecho." });
    router.refresh();
  }

  const pending = items.filter((i) => !i.done && i.status === "pending").sort((a, b) => (a.planned_on < b.planned_on ? -1 : 1));
  const completed = items.filter((i) => i.done).sort((a, b) => (a.planned_on < b.planned_on ? 1 : -1));
  const skipped = items.filter((i) => !i.done && i.status === "skipped");

  return (
    <div className="space-y-4">
      <form
        className="card grid gap-3 p-5 md:grid-cols-[1fr_auto_auto] md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (dayId) act(planDay(dayId, on), "Planificado.");
        }}
      >
        <label className="text-xs text-muted">
          Día de rutina
          <select className="input mt-1 w-full" value={dayId} onChange={(e) => setDayId(e.target.value)} disabled={!dayOptions.length}>
            {dayOptions.length === 0 && <option value="">Crea una rutina primero</option>}
            {dayOptions.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">
          Fecha
          <input type="date" className="input mt-1 w-full" value={on} onChange={(e) => setOn(e.target.value)} />
        </label>
        <button className="btn-primary" disabled={busy || !dayId || !on}>Planificar</button>
      </form>

      {msg?.ok && <p className="text-sm text-good" role="status">{msg.ok}</p>}
      {msg?.error && <p className="text-sm text-bad" role="alert">{msg.error}</p>}

      <Section title={`Pendientes (${pending.length})`} count={pending.length} empty="No tienes sesiones pendientes.">
        {pending.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-2 py-3">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{i.label}</div>
              <div className="text-xs text-muted">{new Date(i.planned_on).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" })}{i.planned_on < today ? " · atrasada" : ""}</div>
            </div>
            <input
              type="date"
              aria-label={`Reprogramar ${i.label}`}
              defaultValue={i.planned_on}
              className="input h-10 w-40"
              onChange={(e) => e.target.value && act(movePlanned(i.id, e.target.value), "Sesión reprogramada.")}
              disabled={busy}
            />
            <button type="button" className="btn min-h-10" disabled={busy} onClick={async () => {
              setBusy(true);
              const r = await startSession({ routineDayId: i.routine_day_id, plannedId: i.id });
              setBusy(false);
              if (!r.ok) return setMsg({ error: r.error });
              router.push(`/vida/gym/entrenar/${r.id}`);
            }}>Empezar</button>
            <button type="button" className="text-xs text-faint underline" disabled={busy} onClick={() => act(setSkipped(i.id, true), "Marcada como saltada.")}>Saltar</button>
            <button type="button" className="text-xs text-bad underline" disabled={busy} onClick={() => { if (confirm("¿Quitar esta planificación?")) act(deletePlanned(i.id), "Planificación quitada."); }}>Quitar</button>
          </li>
        ))}
      </Section>

      <Section title={`Completados (${completed.length})`} count={completed.length} empty="Todavía no has completado ninguna sesión planificada.">
        {completed.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
            <span>{i.label}</span>
            <span className="text-xs text-muted">{new Date(i.planned_on).toLocaleDateString("es-ES", { dateStyle: "medium" })}{i.session_id ? <> · <Link href={`/vida/gym/historial/${i.session_id}`} className="underline">ver</Link></> : null}</span>
          </li>
        ))}
      </Section>

      {skipped.length > 0 && (
        <Section title={`Saltadas (${skipped.length})`} count={skipped.length} empty="">
          {skipped.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm text-muted">
              <span>{i.label} · {new Date(i.planned_on).toLocaleDateString("es-ES", { dateStyle: "medium" })}</span>
              <button type="button" className="text-xs underline" disabled={busy} onClick={() => act(setSkipped(i.id, false), "Vuelve a estar pendiente.")}>Volver a pendiente</button>
            </li>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, count, empty, children }: { title: string; count: number; empty: string; children: React.ReactNode }) {
  const has = count > 0;
  return (
    <section className="card p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {has ? <ul className="mt-2 divide-y divide-line">{children}</ul> : empty ? <p className="mt-2 text-sm text-muted">{empty}</p> : null}
    </section>
  );
}
