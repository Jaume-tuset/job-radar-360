"use client";

import { useActionState } from "react";
import { addGymLog } from "@/app/gym-actions";

export function GymForm() {
  const [state, action, pending] = useActionState(addGymLog, null);
  return (
    <form action={action} className="card grid gap-3 p-5">
      <h2 className="text-sm font-semibold">Anotar ejercicio</h2>
      <input name="exercise" required maxLength={120} placeholder="Ej.: Sentadilla" className="input w-full" />
      <div className="grid grid-cols-3 gap-2">
        <div><label className="label">Series</label><input name="sets" type="number" min={1} max={99} className="input w-full" /></div>
        <div><label className="label">Reps</label><input name="reps" type="number" min={1} max={999} className="input w-full" /></div>
        <div><label className="label">Kg</label><input name="weight" type="number" min={0} step="0.5" className="input w-full" /></div>
      </div>
      <div><label className="label">Fecha</label><input name="date" type="date" className="input w-full" /></div>
      <input name="notes" maxLength={300} placeholder="Notas (opcional)" className="input w-full" />
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Guardando…" : "Anotar"}</button>
        {state?.error && <span className="text-sm text-bad">{state.error}</span>}
        {state?.ok && <span className="text-sm text-good">{state.ok}</span>}
      </div>
    </form>
  );
}
