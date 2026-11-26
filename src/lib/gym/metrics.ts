/** Cálculos de rendimiento sobre datos reales. Sin valores por defecto inventados: si faltan datos, devuelve null. */

export interface SetResult {
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  completed: boolean;
}

/** 1RM estimado (Epley). Solo con 1-10 repeticiones: fuera de ese rango la fórmula pierde fiabilidad. */
export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (!(weightKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > 10) return null;
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

/** Volumen de una serie: peso × repeticiones. Solo cuenta series completadas con peso y reps. */
export function setVolume(s: SetResult): number {
  if (!s.completed || s.weightKg == null || s.reps == null) return 0;
  return Math.round(s.weightKg * s.reps * 100) / 100;
}

export function exerciseVolume(sets: SetResult[]): number {
  return Math.round(sets.reduce((sum, s) => sum + setVolume(s), 0) * 100) / 100;
}

export interface ProgressionTarget {
  repsMin: number;
  repsMax: number;
  targetRir: number | null;
  targetSets: number;
}

export type ProgressionAdvice =
  | { kind: "insufficient"; reason: string }
  | { kind: "increase"; reason: string; suggestedWeightKg: number | null }
  | { kind: "hold"; reason: string }
  | { kind: "reduce"; reason: string };

/**
 * Sugerencia de progresión a partir de la última sesión del ejercicio.
 * Solo sugiere: nunca cambia cargas ni rutinas. Criterio:
 *  - "increase": todas las series objetivo completadas, todas llegan al máximo de repeticiones y el RIR real
 *    es igual o superior al objetivo (quedaba al menos ese margen).
 *  - "reduce": alguna serie por debajo del mínimo de repeticiones.
 *  - "hold": en cualquier otro caso.
 */
export function suggestProgression(last: SetResult[], target: ProgressionTarget): ProgressionAdvice {
  const done = last.filter((s) => s.completed);
  if (done.length < target.targetSets) return { kind: "insufficient", reason: `Faltan series completadas (${done.length} de ${target.targetSets}).` };
  const withData = done.filter((s) => s.weightKg != null && s.reps != null);
  if (withData.length < target.targetSets) return { kind: "insufficient", reason: "Faltan pesos o repeticiones registrados." };
  const weight = Math.max(...withData.map((s) => s.weightKg as number));
  if (withData.some((s) => (s.reps as number) < target.repsMin)) {
    return { kind: "reduce", reason: `Alguna serie quedó por debajo de ${target.repsMin} repeticiones con ${weight} kg.` };
  }
  const rirOk = target.targetRir == null || withData.every((s) => s.rir != null && (s.rir as number) >= target.targetRir!);
  const topReached = withData.every((s) => (s.reps as number) >= target.repsMax);
  if (topReached && rirOk) {
    return {
      kind: "increase",
      reason: `Todas las series llegaron a ${target.repsMax} repeticiones con el RIR objetivo. Puedes valorar subir carga; tú decides.`,
      suggestedWeightKg: null,
    };
  }
  return { kind: "hold", reason: "Mantén la carga hasta llegar al máximo de repeticiones con el RIR objetivo." };
}

/** Evolución semanal de volumen: agrupa por semana ISO (lunes). Entrada: fecha YYYY-MM-DD y volumen. */
export function weekKey(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // lunes = 0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}
