"use client";

import { useActionState } from "react";
import { createGoal } from "@/app/goal-actions";
import { AREAS } from "@/lib/goal-routes";

export function GoalForm() {
  const [state, action, pending] = useActionState(createGoal, null);
  return (
    <form action={action} className="card grid gap-3 p-5 md:grid-cols-2">
      <div className="md:col-span-2">
        <h2 className="text-sm font-semibold">Nuevo objetivo</h2>
        <p className="text-xs text-muted">Al crearlo se genera su ruta de pasos con una explicación sencilla. Puedes marcar cada paso al completarlo.</p>
      </div>
      <div>
        <label className="label">Objetivo</label>
        <input name="title" required minLength={3} maxLength={120} placeholder="Ej.: Perder 5 kg de grasa" className="input w-full" />
      </div>
      <div>
        <label className="label">Área</label>
        <select name="area" className="input w-full" defaultValue="otro">
          {AREAS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Meta concreta (opcional)</label>
        <input name="target" maxLength={120} placeholder="Ej.: 80 kg" className="input w-full" />
      </div>
      <div>
        <label className="label">Fecha límite (opcional)</label>
        <input name="deadline" type="date" className="input w-full" />
      </div>
      <div className="md:col-span-2">
        <label className="label">Por qué lo quieres (opcional)</label>
        <textarea name="why" rows={2} maxLength={500} className="input w-full" />
      </div>
      <div className="flex items-center gap-3 md:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Creando…" : "Crear objetivo y su ruta"}</button>
        {state?.error && <span className="text-sm text-bad">{state.error}</span>}
        {state?.ok && <span className="text-sm text-good">{state.ok}</span>}
      </div>
    </form>
  );
}
