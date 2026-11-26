import { estimateOneRepMax, type SetResult } from "./metrics";

export interface ClockState {
  startedAt: string; // ISO
  pausedSeconds: number;
  pausedAt: string | null; // ISO; null = en marcha
  endedAt: string | null; // ISO; null = sesión abierta
}

/**
 * Tiempo entrenado en segundos. Descuenta las pausas acumuladas y la pausa en curso.
 * Se calcula siempre a partir de fechas guardadas: recargar la página no altera el cronómetro.
 */
export function elapsedSeconds(state: ClockState, now: Date = new Date()): number {
  const start = Date.parse(state.startedAt);
  const end = state.endedAt ? Date.parse(state.endedAt) : now.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  let pausedMs = state.pausedSeconds * 1000;
  if (state.pausedAt && !state.endedAt) {
    const p = Date.parse(state.pausedAt);
    if (Number.isFinite(p) && end >= p) pausedMs += end - p;
  }
  return Math.max(0, Math.floor((end - start - pausedMs) / 1000));
}

/** Formato mm:ss, o h:mm:ss a partir de una hora. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export interface RecordCandidate {
  exerciseName: string;
  kind: "max_weight" | "max_reps" | "e1rm" | "set_volume";
  value: number;
  weightKg: number | null;
  reps: number | null;
}

/**
 * Mejores marcas de una sesión por ejercicio. Solo cuentan series completadas con datos reales.
 * - max_weight: mayor peso levantado con al menos 1 repetición.
 * - max_reps: mayor número de repeticiones en una serie (sin peso, p. ej., peso corporal).
 * - e1rm: mejor 1RM estimado (solo series de 1 a 10 repeticiones).
 * - set_volume: mayor volumen de una sola serie (peso × repeticiones).
 */
export function sessionRecords(exercises: { name: string; sets: SetResult[] }[]): RecordCandidate[] {
  const out: RecordCandidate[] = [];
  for (const ex of exercises) {
    const done = ex.sets.filter((s) => s.completed && s.reps != null && s.reps > 0);
    if (!done.length) continue;
    const withWeight = done.filter((s) => s.weightKg != null && s.weightKg > 0);
    if (withWeight.length) {
      const top = withWeight.reduce((a, b) => ((b.weightKg as number) > (a.weightKg as number) ? b : a));
      out.push({ exerciseName: ex.name, kind: "max_weight", value: top.weightKg as number, weightKg: top.weightKg, reps: top.reps });
      const e1 = withWeight
        .map((s) => ({ s, v: estimateOneRepMax(s.weightKg as number, s.reps as number) }))
        .filter((x): x is { s: SetResult; v: number } => x.v != null)
        .reduce<{ s: SetResult; v: number } | null>((a, b) => (!a || b.v > a.v ? b : a), null);
      if (e1) out.push({ exerciseName: ex.name, kind: "e1rm", value: e1.v, weightKg: e1.s.weightKg, reps: e1.s.reps });
      const vol = withWeight.reduce((a, b) => ((b.weightKg as number) * (b.reps as number) > (a.weightKg as number) * (a.reps as number) ? b : a));
      out.push({ exerciseName: ex.name, kind: "set_volume", value: (vol.weightKg as number) * (vol.reps as number), weightKg: vol.weightKg, reps: vol.reps });
    } else {
      const top = done.reduce((a, b) => ((b.reps as number) > (a.reps as number) ? b : a));
      out.push({ exerciseName: ex.name, kind: "max_reps", value: top.reps as number, weightKg: null, reps: top.reps });
    }
  }
  return out.filter((r) => r.value > 0);
}

/** Solo devuelve los récords que superan la marca anterior guardada para ese ejercicio y tipo. */
export function newRecords(candidates: RecordCandidate[], previous: Map<string, number>): RecordCandidate[] {
  return candidates.filter((c) => c.value > (previous.get(`${c.exerciseName}|${c.kind}`) ?? 0));
}
