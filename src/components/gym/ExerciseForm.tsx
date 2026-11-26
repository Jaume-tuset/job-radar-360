"use client";

import { useState, useTransition } from "react";
import { createExercise, updateExercise } from "@/app/gym-performance-actions";
import { EQUIPMENT, MUSCLES } from "@/lib/gym/catalog";

export interface ExerciseFormValue {
  id?: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  instructions: string;
  technicalNotes: string;
  videoUrl: string;
  defaultRestSeconds: string;
  defaultRepMin: string;
  defaultRepMax: string;
}

export const emptyExercise: ExerciseFormValue = {
  name: "",
  primaryMuscle: "pecho",
  secondaryMuscles: [],
  equipment: "barra",
  instructions: "",
  technicalNotes: "",
  videoUrl: "",
  defaultRestSeconds: "120",
  defaultRepMin: "8",
  defaultRepMax: "12",
};

const num = (s: string) => (s.trim() === "" ? null : Number(s));

export function ExerciseForm({ initial, onDone, onCancel }: { initial: ExerciseFormValue; onDone: (msg: string) => void; onCancel: () => void }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof ExerciseFormValue>(k: K, val: ExerciseFormValue[K]) => setV((cur) => ({ ...cur, [k]: val }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      name: v.name,
      primaryMuscle: v.primaryMuscle,
      secondaryMuscles: v.secondaryMuscles,
      equipment: v.equipment,
      instructions: v.instructions,
      technicalNotes: v.technicalNotes,
      videoUrl: v.videoUrl,
      defaultRestSeconds: num(v.defaultRestSeconds),
      defaultRepMin: num(v.defaultRepMin),
      defaultRepMax: num(v.defaultRepMax),
    };
    start(async () => {
      const r = v.id ? await updateExercise(v.id, payload) : await createExercise(payload);
      if (!r.ok) setError(r.error);
      else onDone(r.message ?? "Guardado.");
    });
  }

  return (
    <form onSubmit={submit} className="card grid gap-4 p-5 md:grid-cols-2" aria-label={v.id ? "Editar ejercicio" : "Nuevo ejercicio"}>
      <h2 className="text-sm font-semibold md:col-span-2">{v.id ? "Editar ejercicio" : "Nuevo ejercicio personalizado"}</h2>
      <label className="text-xs text-muted md:col-span-2">
        Nombre
        <input className="input mt-1 w-full" value={v.name} maxLength={120} required onChange={(e) => set("name", e.target.value)} />
      </label>
      <label className="text-xs text-muted">
        Grupo muscular principal
        <select className="input mt-1 w-full" value={v.primaryMuscle} onChange={(e) => set("primaryMuscle", e.target.value)}>
          {MUSCLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">
        Equipamiento
        <select className="input mt-1 w-full" value={v.equipment} onChange={(e) => set("equipment", e.target.value)}>
          {EQUIPMENT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <fieldset className="text-xs text-muted md:col-span-2">
        <legend className="mb-1">Músculos secundarios</legend>
        <div className="flex flex-wrap gap-2">
          {MUSCLES.filter(([k]) => k !== v.primaryMuscle).map(([k, l]) => {
            const on = v.secondaryMuscles.includes(k);
            return (
              <button
                type="button"
                key={k}
                aria-pressed={on}
                onClick={() => set("secondaryMuscles", on ? v.secondaryMuscles.filter((x) => x !== k) : [...v.secondaryMuscles, k].slice(0, 6))}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${on ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-fg"}`}
              >
                {l}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="text-xs text-muted md:col-span-2">
        Instrucciones de ejecución
        <textarea className="input mt-1 w-full" rows={3} maxLength={3000} value={v.instructions} onChange={(e) => set("instructions", e.target.value)} />
      </label>
      <label className="text-xs text-muted md:col-span-2">
        Observaciones técnicas
        <textarea className="input mt-1 w-full" rows={2} maxLength={1000} value={v.technicalNotes} onChange={(e) => set("technicalNotes", e.target.value)} />
      </label>
      <label className="text-xs text-muted md:col-span-2">
        Enlace a vídeo demostrativo (opcional)
        <input className="input mt-1 w-full" type="url" placeholder="https://" maxLength={300} value={v.videoUrl} onChange={(e) => set("videoUrl", e.target.value)} />
      </label>
      <label className="text-xs text-muted">
        Descanso recomendado (segundos)
        <input className="input mt-1 w-full" type="number" min={0} max={1800} value={v.defaultRestSeconds} onChange={(e) => set("defaultRestSeconds", e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">
          Reps mín.
          <input className="input mt-1 w-full" type="number" min={1} max={999} value={v.defaultRepMin} onChange={(e) => set("defaultRepMin", e.target.value)} />
        </label>
        <label className="text-xs text-muted">
          Reps máx.
          <input className="input mt-1 w-full" type="number" min={1} max={999} value={v.defaultRepMax} onChange={(e) => set("defaultRepMax", e.target.value)} />
        </label>
      </div>
      {error && <p className="text-sm text-bad md:col-span-2" role="alert">{error}</p>}
      <div className="flex gap-2 md:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Guardando…" : "Guardar ejercicio"}</button>
        <button type="button" className="btn" onClick={onCancel} disabled={pending}>Cancelar</button>
      </div>
    </form>
  );
}
