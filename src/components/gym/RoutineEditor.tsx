"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveRoutine } from "@/app/gym-performance-actions";
import { MUSCLE_LABEL } from "@/lib/gym/catalog";
import { moveItem } from "@/lib/gym/validation";

export interface LibraryOption {
  id: string;
  name: string;
  primary_muscle: string;
}

export interface TargetDraft {
  key: string;
  exerciseId: string | null;
  exerciseName: string;
  primaryMuscle: string;
  targetSets: string;
  targetRepsMin: string;
  targetRepsMax: string;
  targetWeightKg: string;
  targetRir: string;
  restSeconds: string;
  notes: string;
}

export interface DayDraft {
  key: string;
  name: string;
  exercises: TargetDraft[];
}

export interface RoutineDraft {
  name: string;
  description: string;
  days: DayDraft[];
}

let counter = 0;
const nextKey = () => `k${Date.now().toString(36)}${(counter++).toString(36)}`;

const blankTarget = (ex: LibraryOption): TargetDraft => ({
  key: nextKey(),
  exerciseId: ex.id,
  exerciseName: ex.name,
  primaryMuscle: ex.primary_muscle,
  targetSets: "3",
  targetRepsMin: "8",
  targetRepsMax: "12",
  targetWeightKg: "",
  targetRir: "2",
  restSeconds: "120",
  notes: "",
});

const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));

export function RoutineEditor({ routineId, initial, library }: { routineId: string; initial: RoutineDraft; library: LibraryOption[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<RoutineDraft>(initial);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [picker, setPicker] = useState<{ mode: "add"; day: number } | { mode: "replace"; day: number; ex: number } | null>(null);
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const dragRef = useRef<{ day: number; from: number } | null>(null);
  const [dragOver, setDragOver] = useState<{ day: number; at: number } | null>(null);

  const change = (fn: (d: RoutineDraft) => RoutineDraft) => {
    setDraft((cur) => fn(cur));
    setDirty(true);
    setMsg(null);
  };

  const patchDay = (di: number, fn: (d: DayDraft) => DayDraft) => change((d) => ({ ...d, days: d.days.map((x, i) => (i === di ? fn(x) : x)) }));
  const patchTarget = (di: number, ei: number, patch: Partial<TargetDraft>) =>
    patchDay(di, (d) => ({ ...d, exercises: d.exercises.map((x, i) => (i === ei ? { ...x, ...patch } : x)) }));

  const filteredLib = useMemo(() => {
    const term = q.trim().toLowerCase();
    return library.filter((e) => !term || e.name.toLowerCase().includes(term)).slice(0, 60);
  }, [library, q]);

  const totalSets = draft.days.reduce((s, d) => s + d.exercises.reduce((x, e) => x + (Number(e.targetSets) || 0), 0), 0);

  function save() {
    setMsg(null);
    const payload = {
      name: draft.name,
      description: draft.description || null,
      days: draft.days.map((d) => ({
        name: d.name,
        exercises: d.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          exerciseName: e.exerciseName,
          primaryMuscle: e.primaryMuscle,
          targetSets: Number(e.targetSets),
          targetRepsMin: Number(e.targetRepsMin),
          targetRepsMax: Number(e.targetRepsMax),
          targetWeightKg: numOrNull(e.targetWeightKg),
          targetRir: numOrNull(e.targetRir),
          restSeconds: Number(e.restSeconds),
          notes: e.notes || null,
        })),
      })),
    };
    start(async () => {
      const r = await saveRoutine(routineId, payload);
      if (r.ok) {
        setDirty(false);
        setMsg({ ok: "Rutina guardada. Tus entrenamientos anteriores no cambian." });
        router.refresh();
      } else setMsg({ error: r.error });
    });
  }

  return (
    <div className="space-y-5">
      <div className="sticky top-2 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel/95 p-3 shadow-sm backdrop-blur">
        <button type="button" className="btn-primary" disabled={pending || !dirty || !draft.name.trim()} onClick={save}>
          {pending ? "Guardando…" : "Guardar rutina"}
        </button>
        {dirty && !pending && <span className="text-xs text-warn">Cambios sin guardar</span>}
        {msg?.ok && <span className="text-sm text-good" role="status">{msg.ok}</span>}
        {msg?.error && <span className="text-sm text-bad" role="alert">{msg.error}</span>}
      </div>
      <section className="card grid gap-3 p-5 md:grid-cols-2">
        <label className="text-xs text-muted">
          Nombre
          <input className="input mt-1 w-full" value={draft.name} maxLength={120} onChange={(e) => change((d) => ({ ...d, name: e.target.value }))} />
        </label>
        <label className="text-xs text-muted">
          Notas de la rutina (opcional)
          <input className="input mt-1 w-full" value={draft.description} maxLength={1000} onChange={(e) => change((d) => ({ ...d, description: e.target.value }))} />
        </label>
        <p className="text-xs text-faint md:col-span-2">{draft.days.length} {draft.days.length === 1 ? "día" : "días"} · {draft.days.reduce((s, d) => s + d.exercises.length, 0)} ejercicios · {totalSets} series objetivo</p>
      </section>

      {draft.days.map((day, di) => (
        <section key={day.key} className="card space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <input className="input min-w-0 flex-1 font-semibold" value={day.name} maxLength={80} aria-label={`Nombre del día ${di + 1}`} onChange={(e) => patchDay(di, (d) => ({ ...d, name: e.target.value }))} />
            <button type="button" className="btn text-xs" onClick={() => setPicker({ mode: "add", day: di })}>+ Ejercicio</button>
            <button
              type="button"
              className="btn text-xs text-bad"
              onClick={() => {
                if (confirm(`¿Quitar el día «${day.name}» de la rutina?`)) change((d) => ({ ...d, days: d.days.filter((_, i) => i !== di) }));
              }}
            >
              Quitar día
            </button>
          </div>

          {day.exercises.length === 0 && <p className="text-sm text-muted">Sin ejercicios. Añade el primero.</p>}

          <ul className="space-y-2">
            {day.exercises.map((ex, ei) => {
              const isOver = dragOver?.day === di && dragOver.at === ei && dragRef.current?.day === di;
              return (
                <li
                  key={ex.key}
                  draggable
                  onDragStart={(e) => {
                    dragRef.current = { day: di, from: ei };
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    if (dragRef.current?.day !== di) return;
                    e.preventDefault();
                    setDragOver({ day: di, at: ei });
                  }}
                  onDragEnd={() => {
                    dragRef.current = null;
                    setDragOver(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = dragRef.current;
                    dragRef.current = null;
                    setDragOver(null);
                    if (!from || from.day !== di) return;
                    change((d) => ({ ...d, days: d.days.map((x, i) => (i === di ? { ...x, exercises: moveItem(x.exercises, from.from, ei) } : x)) }));
                  }}
                  className={`rounded-xl border p-3 transition-all duration-150 ${isOver ? "border-accent bg-accent/10" : "border-line bg-panel-2/40"}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="cursor-grab select-none text-faint" aria-hidden="true" title="Arrastra para reordenar">⠿</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{ex.exerciseName}</div>
                      <div className="text-xs text-faint">{MUSCLE_LABEL[ex.primaryMuscle as keyof typeof MUSCLE_LABEL] ?? ex.primaryMuscle}</div>
                    </div>
                    <button type="button" aria-label="Subir" disabled={ei === 0} className="btn px-2 py-1 text-xs" onClick={() => change((d) => ({ ...d, days: d.days.map((x, i) => (i === di ? { ...x, exercises: moveItem(x.exercises, ei, ei - 1) } : x)) }))}>↑</button>
                    <button type="button" aria-label="Bajar" disabled={ei === day.exercises.length - 1} className="btn px-2 py-1 text-xs" onClick={() => change((d) => ({ ...d, days: d.days.map((x, i) => (i === di ? { ...x, exercises: moveItem(x.exercises, ei, ei + 1) } : x)) }))}>↓</button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    <Field label="Series" value={ex.targetSets} type="number" min={1} max={20} onChange={(v) => patchTarget(di, ei, { targetSets: v })} />
                    <Field label="Reps mín" value={ex.targetRepsMin} type="number" min={1} max={999} onChange={(v) => patchTarget(di, ei, { targetRepsMin: v })} />
                    <Field label="Reps máx" value={ex.targetRepsMax} type="number" min={1} max={999} onChange={(v) => patchTarget(di, ei, { targetRepsMax: v })} />
                    <Field label="Peso (kg)" value={ex.targetWeightKg} type="number" min={0} max={1000} step="0.5" onChange={(v) => patchTarget(di, ei, { targetWeightKg: v })} />
                    <Field label="RIR" value={ex.targetRir} type="number" min={0} max={10} onChange={(v) => patchTarget(di, ei, { targetRir: v })} />
                    <Field label="Descanso (s)" value={ex.restSeconds} type="number" min={0} max={1800} onChange={(v) => patchTarget(di, ei, { restSeconds: v })} />
                    <label className="text-xs text-muted">
                      Notas
                      <input className="input mt-1 w-full" value={ex.notes} maxLength={500} onChange={(e) => patchTarget(di, ei, { notes: e.target.value })} />
                    </label>
                  </div>

                  <div className="mt-2 flex gap-3 text-xs">
                    <button type="button" className="underline" onClick={() => setPicker({ mode: "replace", day: di, ex: ei })}>Sustituir ejercicio</button>
                    <button type="button" className="text-bad underline" onClick={() => change((d) => ({ ...d, days: d.days.map((x, i) => (i === di ? { ...x, exercises: x.exercises.filter((_, j) => j !== ei) } : x)) }))}>Quitar</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <button
        type="button"
        className="btn w-full"
        onClick={() => change((d) => ({ ...d, days: [...d.days, { key: nextKey(), name: `Día ${d.days.length + 1}`, exercises: [] }] }))}
      >
        + Añadir día
      </button>

      {picker && (
        <section className="card space-y-3 p-5" aria-label="Biblioteca de ejercicios">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{picker.mode === "add" ? "Añadir ejercicio" : "Sustituir por"}</h2>
            <button type="button" className="text-xs text-faint underline" onClick={() => setPicker(null)}>Cerrar</button>
          </div>
          <input className="input w-full" placeholder="Buscar en la biblioteca" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <ul className="max-h-72 divide-y divide-line overflow-auto rounded-lg border border-line">
            {filteredLib.map((ex) => (
              <li key={ex.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-panel-2"
                  onClick={() => {
                    if (picker.mode === "add") {
                      change((d) => ({ ...d, days: d.days.map((x, i) => (i === picker.day ? { ...x, exercises: [...x.exercises, blankTarget(ex)] } : x)) }));
                    } else {
                      patchTarget(picker.day, picker.ex, { exerciseId: ex.id, exerciseName: ex.name, primaryMuscle: ex.primary_muscle });
                    }
                    setPicker(null);
                    setQ("");
                  }}
                >
                  <span>{ex.name}</span>
                  <span className="text-xs text-faint">{MUSCLE_LABEL[ex.primary_muscle as keyof typeof MUSCLE_LABEL] ?? ex.primary_muscle}</span>
                </button>
              </li>
            ))}
            {filteredLib.length === 0 && <li className="px-3 py-3 text-sm text-muted">Sin resultados. Créalo en Ejercicios.</li>}
          </ul>
        </section>
      )}

    </div>
  );
}

function Field({ label, value, onChange, type, min, max, step }: { label: string; value: string; onChange: (v: string) => void; type?: string; min?: number; max?: number; step?: string }) {
  return (
    <label className="text-xs text-muted">
      {label}
      <input className="input mt-1 w-full" type={type} min={min} max={max} step={step} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
