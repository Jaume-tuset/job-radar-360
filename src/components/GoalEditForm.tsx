"use client";

import { useActionState } from "react";
import { updateGoal } from "@/app/goal-actions";

export function GoalEditForm({ id, why, target, deadline }: { id: number; why: string | null; target: string | null; deadline: string | null }) {
  const [state, action, pending] = useActionState(updateGoal.bind(null, id), null);
  return (
    <form action={action} className="mt-4 space-y-2 border-t border-line pt-4">
      <label className="label">Descripción</label>
      <textarea name="why" rows={3} maxLength={500} defaultValue={why ?? ""} placeholder="Por qué lo quieres y qué significa para ti" className="input w-full" />
      <label className="label">Meta concreta</label>
      <input name="target" maxLength={120} defaultValue={target ?? ""} className="input w-full" />
      <label className="label">Fecha límite</label>
      <input name="deadline" type="date" defaultValue={deadline ?? ""} className="input w-full" />
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
        {state?.error && <span className="text-sm text-bad">{state.error}</span>}
        {state?.ok && <span className="text-sm text-good">{state.ok}</span>}
      </div>
    </form>
  );
}
