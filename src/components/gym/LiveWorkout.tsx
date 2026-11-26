"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addExerciseToSession,
  addSet,
  discardSession,
  finishSession,
  removeSet,
  removeWorkoutExercise,
  setPaused,
  setRest,
  updateSet,
} from "@/app/gym-session-actions";
import { MUSCLE_LABEL } from "@/lib/gym/catalog";
import { elapsedSeconds, formatClock } from "@/lib/gym/session";

export interface LiveSession {
  id: string;
  name: string;
  startedAt: string;
  pausedSeconds: number;
  pausedAt: string | null;
}

export interface LiveSet {
  id: string;
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  completed: boolean;
}

export interface LiveExercise {
  id: string;
  name: string;
  muscle: string;
  restSeconds: number;
  targetSets: number | null;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetWeightKg: number | null;
  targetRir: number | null;
  notes: string | null;
  sets: LiveSet[];
  last: { weightKg: number | null; reps: number | null; rir: number | null }[];
}

const fmtNum = (n: number | null) => (n == null ? "" : String(n));
const parse = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

export function LiveWorkout({ session, exercises: initial, library }: { session: LiveSession; exercises: LiveExercise[]; library: { id: string; name: string; primary_muscle: string }[] }) {
  const router = useRouter();
  const [exercises, setExercises] = useState<LiveExercise[]>(initial);
  const [paused, setPausedState] = useState(session.pausedAt != null);
  const [clock, setClock] = useState<{ now: number; pausedAt: string | null; pausedSeconds: number }>({ now: 0, pausedAt: session.pausedAt, pausedSeconds: session.pausedSeconds });
  const [rest, setRestState] = useState<{ endsAt: number; total: number; label: string } | null>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const [q, setQ] = useState("");
  const [notes, setNotes] = useState("");
  const [finishing, setFinishing] = useState(false);

  // Tras cada refresco del servidor (serie o ejercicio añadido) se toman los datos reales.
  useEffect(() => setExercises(initial), [initial]);

  // El reloj empieza tras montar (evita diferencias entre servidor y cliente).
  useEffect(() => {
    const tick = () => setClock((c) => ({ ...c, now: Date.now() }));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const elapsed = clock.now ? elapsedSeconds({ startedAt: session.startedAt, pausedSeconds: clock.pausedSeconds, pausedAt: clock.pausedAt, endedAt: null }, new Date(clock.now)) : 0;
  const remaining = rest && clock.now ? Math.ceil((rest.endsAt - clock.now) / 1000) : null;

  useEffect(() => {
    if (rest && remaining != null && remaining <= 0) {
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {
        /* sin vibración */
      }
      setRestState(null);
    }
  }, [rest, remaining]);

  const totals = useMemo(() => {
    let done = 0;
    let volume = 0;
    for (const e of exercises) for (const s of e.sets) if (s.completed) {
      done++;
      if (s.weightKg && s.reps) volume += s.weightKg * s.reps;
    }
    return { done, volume: Math.round(volume) };
  }, [exercises]);

  function patchSet(weId: string, setId: string, patch: Partial<LiveSet>) {
    setExercises((cur) => cur.map((e) => (e.id !== weId ? e : { ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) })));
  }

  async function saveSet(ex: LiveExercise, set: LiveSet, completed: boolean) {
    setMsg(null);
    const r = await updateSet(set.id, { weightKg: set.weightKg, reps: set.reps, rir: set.rir, completed });
    if (!r.ok) {
      setMsg({ error: r.error });
      if (completed) patchSet(ex.id, set.id, { completed: false });
      return false;
    }
    return true;
  }

  async function toggleComplete(ex: LiveExercise, set: LiveSet) {
    const next = !set.completed;
    patchSet(ex.id, set.id, { completed: next });
    const ok = await saveSet(ex, { ...set, completed: next }, next);
    if (ok && next && ex.restSeconds > 0) {
      setRestState({ endsAt: Date.now() + ex.restSeconds * 1000, total: ex.restSeconds, label: ex.name });
    }
  }

  async function run(p: Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await p;
      if (!r.ok) setMsg({ error: r.error });
      else {
        if (r.message) setMsg({ ok: r.message });
        after?.();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function togglePause() {
    const next = !paused;
    setBusy(true);
    const r = await setPaused(session.id, next);
    setBusy(false);
    if (!r.ok) return setMsg({ error: r.error });
    setPausedState(next);
    setClock((c) => {
      if (next) return { ...c, pausedAt: new Date().toISOString() };
      const extra = c.pausedAt ? Math.max(0, Math.round((Date.now() - Date.parse(c.pausedAt)) / 1000)) : 0;
      return { ...c, pausedAt: null, pausedSeconds: c.pausedSeconds + extra };
    });
  }

  const pickable = library.filter((e) => !q.trim() || e.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);

  return (
    <div className="space-y-4 pb-40">
      <header className="card sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 p-4 backdrop-blur">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{session.name}</div>
          <div className="text-xs text-muted">{totals.done} series · {totals.volume.toLocaleString("es-ES")} kg de volumen</div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`font-mono text-2xl tabular-nums ${paused ? "text-warn" : ""}`} aria-live="off" aria-label="Tiempo entrenado">
            {clock.now ? formatClock(elapsed) : "--:--"}
          </span>
          <button type="button" className="btn min-h-11 px-4" onClick={togglePause} disabled={busy}>{paused ? "Reanudar" : "Pausar"}</button>
        </div>
      </header>

      {msg?.error && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad" role="alert">{msg.error}</p>}
      {msg?.ok && <p className="rounded-xl border border-good/40 bg-good/10 p-3 text-sm text-good" role="status">{msg.ok}</p>}
      {paused && <p className="text-sm text-warn">En pausa: el cronómetro no cuenta. Tus series siguen guardadas.</p>}

      {exercises.length === 0 && <p className="card p-6 text-sm text-muted">Sin ejercicios. Añade el primero abajo.</p>}

      {exercises.map((ex) => (
        <section key={ex.id} className="card p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold">{ex.name}</h2>
              <div className="text-xs text-faint">{MUSCLE_LABEL[ex.muscle as keyof typeof MUSCLE_LABEL] ?? ex.muscle}</div>
              <div className="mt-1 text-xs text-muted">
                Objetivo: {ex.targetSets ?? "–"} × {ex.targetRepsMin ?? "–"}–{ex.targetRepsMax ?? "–"}
                {ex.targetWeightKg != null ? ` · ${ex.targetWeightKg} kg` : ""}
                {ex.targetRir != null ? ` · RIR ${ex.targetRir}` : ""}
              </div>
              {ex.notes && <div className="mt-1 text-xs text-faint">{ex.notes}</div>}
            </div>
            <button
              type="button"
              className="text-xs text-faint underline"
              onClick={() => {
                if (confirm(`¿Quitar «${ex.name}» de este entrenamiento? Sus series de hoy se borran.`)) run(removeWorkoutExercise(ex.id));
              }}
            >
              Quitar
            </button>
          </div>

          {ex.last.length > 0 && (
            <div className="mt-3 rounded-lg bg-panel-2 p-2.5 text-xs text-muted">
              <span className="text-faint">Última vez: </span>
              {ex.last.map((s, i) => (
                <span key={i} className="mr-2 tabular-nums">
                  {s.weightKg ?? "–"} kg × {s.reps ?? "–"}{s.rir != null ? ` @${s.rir}` : ""}
                </span>
              ))}
            </div>
          )}

          <div className="mt-3 grid grid-cols-[2.5rem_1fr_1fr_1fr_3rem] items-center gap-2 text-xs text-faint">
            <span>#</span><span>Kg</span><span>Reps</span><span>RIR</span><span className="text-center">OK</span>
          </div>
          <ul className="mt-1 space-y-2">
            {ex.sets.map((set, idx) => (
              <li key={set.id} className={`grid grid-cols-[2.5rem_1fr_1fr_1fr_3rem] items-center gap-2 transition-opacity ${set.completed ? "opacity-70" : ""}`}>
                <span className="text-sm tabular-nums text-muted">{idx + 1}</span>
                <input
                  className="input h-12 w-full text-center text-base"
                  inputMode="decimal"
                  aria-label={`Kg serie ${idx + 1} de ${ex.name}`}
                  value={fmtNum(set.weightKg)}
                  onChange={(e) => patchSet(ex.id, set.id, { weightKg: parse(e.target.value) })}
                  onBlur={() => saveSet(ex, set, set.completed)}
                />
                <input
                  className="input h-12 w-full text-center text-base"
                  inputMode="numeric"
                  aria-label={`Repeticiones serie ${idx + 1} de ${ex.name}`}
                  value={fmtNum(set.reps)}
                  onChange={(e) => patchSet(ex.id, set.id, { reps: parse(e.target.value) })}
                  onBlur={() => saveSet(ex, set, set.completed)}
                />
                <input
                  className="input h-12 w-full text-center text-base"
                  inputMode="numeric"
                  aria-label={`RIR serie ${idx + 1} de ${ex.name}`}
                  value={fmtNum(set.rir)}
                  onChange={(e) => patchSet(ex.id, set.id, { rir: parse(e.target.value) })}
                  onBlur={() => saveSet(ex, set, set.completed)}
                />
                <button
                  type="button"
                  aria-pressed={set.completed}
                  aria-label={set.completed ? `Desmarcar serie ${idx + 1}` : `Completar serie ${idx + 1}`}
                  onClick={() => toggleComplete(ex, set)}
                  className={`h-12 w-12 rounded-xl border text-lg font-semibold transition-all duration-150 active:scale-90 ${set.completed ? "border-good bg-good/20 text-good" : "border-line bg-panel-2 text-faint hover:text-fg"}`}
                >
                  {set.completed ? "✓" : ""}
                </button>
                <span className="sr-only">Serie {idx + 1}</span>
                <button
                  type="button"
                  className="col-span-5 -mt-1 justify-self-end text-[11px] text-faint underline"
                  onClick={() => {
                    if (confirm("¿Borrar esta serie?")) run(removeSet(set.id));
                  }}
                >
                  Borrar serie
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className="btn min-h-11" disabled={busy} onClick={() => run(addSet(ex.id))}>+ Serie</button>
            <label className="flex items-center gap-2 text-xs text-muted">
              Descanso (s)
              <input
                className="input h-11 w-24 text-center"
                inputMode="numeric"
                defaultValue={ex.restSeconds}
                aria-label={`Descanso de ${ex.name} en segundos`}
                onBlur={async (e) => {
                  const v = Math.round(Number(e.target.value));
                  if (!Number.isFinite(v) || v < 0 || v > 1800 || v === ex.restSeconds) return;
                  const r = await setRest(ex.id, v);
                  if (!r.ok) return setMsg({ error: r.error });
                  setExercises((cur) => cur.map((x) => (x.id === ex.id ? { ...x, restSeconds: v } : x)));
                }}
              />
            </label>
          </div>
        </section>
      ))}

      {picker ? (
        <section className="card space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Añadir ejercicio</h2>
            <button type="button" className="text-xs text-faint underline" onClick={() => setPicker(false)}>Cerrar</button>
          </div>
          <input className="input h-11 w-full" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <ul className="max-h-64 divide-y divide-line overflow-auto rounded-lg border border-line">
            {pickable.map((ex) => (
              <li key={ex.id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center justify-between px-3 text-left text-sm hover:bg-panel-2"
                  disabled={busy}
                  onClick={() => {
                    setPicker(false);
                    setQ("");
                    run(addExerciseToSession(session.id, ex.id));
                  }}
                >
                  {ex.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <button type="button" className="btn w-full min-h-11" onClick={() => setPicker(true)}>+ Añadir ejercicio</button>
      )}

      {finishing && (
        <section className="card space-y-3 p-4">
          <h2 className="text-sm font-semibold">Finalizar y guardar</h2>
          <textarea className="input w-full" rows={2} maxLength={1000} placeholder="Notas de la sesión (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary min-h-11"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const r = await finishSession(session.id, notes);
                setBusy(false);
                if (!r.ok) return setMsg({ error: r.error });
                router.push("/vida/gym/entrenar");
                router.refresh();
              }}
            >
              {busy ? "Guardando…" : "Guardar entrenamiento"}
            </button>
            <button type="button" className="btn min-h-11" onClick={() => setFinishing(false)} disabled={busy}>Seguir entrenando</button>
          </div>
        </section>
      )}

      {rest && remaining != null && (
        <div className="fixed inset-x-3 bottom-[8.5rem] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-panel/95 p-3 shadow-lg backdrop-blur md:bottom-6" role="timer" aria-label="Descanso">
          <div className="min-w-0">
            <div className="truncate text-xs text-muted">Descanso · {rest.label}</div>
            <div className="font-mono text-2xl tabular-nums text-accent">{formatClock(Math.max(0, remaining))}</div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn min-h-11 px-3" onClick={() => setRestState((r) => (r ? { ...r, endsAt: r.endsAt - 15000 } : r))}>−15</button>
            <button type="button" className="btn min-h-11 px-3" onClick={() => setRestState((r) => (r ? { ...r, endsAt: r.endsAt + 15000 } : r))}>+15</button>
            <button type="button" className="btn-primary min-h-11 px-3" onClick={() => setRestState(null)}>Saltar</button>
          </div>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-[4.25rem] z-10 border-t border-line bg-panel/95 p-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="text-xs text-bad underline"
            disabled={busy}
            onClick={async () => {
              if (!confirm("¿Descartar este entrenamiento? No se guardará en el historial.")) return;
              setBusy(true);
              const r = await discardSession(session.id);
              setBusy(false);
              if (!r.ok) return setMsg({ error: r.error });
              router.push("/vida/gym/entrenar");
              router.refresh();
            }}
          >
            Descartar
          </button>
          {!finishing && (
            <button type="button" className="btn-primary min-h-11 px-6" onClick={() => setFinishing(true)} disabled={busy}>
              Finalizar entrenamiento
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
