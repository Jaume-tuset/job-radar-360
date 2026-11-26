import { estimateOneRepMax, weekKey } from "./metrics";

export interface StatSet {
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  completed: boolean;
}

export interface StatExercise {
  name: string;
  muscle: string;
  sets: StatSet[];
}

export interface StatSession {
  id: string;
  name: string;
  startedAt: string; // ISO
  durationSeconds: number;
  exercises: StatExercise[];
}

const dayOf = (iso: string) => iso.slice(0, 10);

export function sessionVolume(s: StatSession): number {
  let v = 0;
  for (const e of s.exercises) for (const x of e.sets) if (x.completed && x.weightKg && x.reps) v += x.weightKg * x.reps;
  return Math.round(v * 100) / 100;
}

export function sessionCompletedSets(s: StatSession): number {
  return s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.completed).length, 0);
}

/** Semana ISO (lunes) de una fecha ISO. */
export const weekOf = (iso: string) => weekKey(dayOf(iso));

export interface Overview {
  week: string;
  sessions: number;
  seconds: number;
  exercises: number;
  sets: number;
  volume: number;
  lastSession: StatSession | null;
  streakWeeks: number;
}

/**
 * Resumen de la semana en curso más la racha: semanas consecutivas, hacia atrás, con al menos una sesión.
 * Si la semana actual aún no tiene sesiones, la racha cuenta desde la semana anterior (no se rompe en lunes).
 */
export function overview(sessions: StatSession[], now: Date = new Date()): Overview {
  const current = weekKey(now.toISOString().slice(0, 10));
  const done = sessions.filter((s) => s.startedAt);
  const thisWeek = done.filter((s) => weekOf(s.startedAt) === current);
  const weeksWithSessions = new Set(done.map((s) => weekOf(s.startedAt)));

  let cursor = weeksWithSessions.has(current) ? current : shiftWeek(current, -1);
  let streak = 0;
  while (weeksWithSessions.has(cursor)) {
    streak++;
    cursor = shiftWeek(cursor, -1);
  }

  const sorted = [...done].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  return {
    week: current,
    sessions: thisWeek.length,
    seconds: thisWeek.reduce((s, x) => s + x.durationSeconds, 0),
    exercises: thisWeek.reduce((s, x) => s + x.exercises.length, 0),
    sets: thisWeek.reduce((s, x) => s + sessionCompletedSets(x), 0),
    volume: Math.round(thisWeek.reduce((s, x) => s + sessionVolume(x), 0) * 100) / 100,
    lastSession: sorted[0] ?? null,
    streakWeeks: streak,
  };
}

/** Desplaza una semana (YYYY-MM-DD del lunes) N semanas. */
export function shiftWeek(monday: string, weeks: number): string {
  const d = new Date(`${monday}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

/** Actividad de las últimas N semanas, de la más antigua a la actual (incluye semanas vacías). */
export function weeklyActivity(sessions: StatSession[], weeks: number, now: Date = new Date()): { week: string; sessions: number; volume: number }[] {
  const current = weekKey(now.toISOString().slice(0, 10));
  const out: { week: string; sessions: number; volume: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) out.push({ week: shiftWeek(current, -i), sessions: 0, volume: 0 });
  const index = new Map(out.map((o, i) => [o.week, i]));
  for (const s of sessions) {
    const i = index.get(weekOf(s.startedAt));
    if (i == null) continue;
    out[i].sessions++;
    out[i].volume += sessionVolume(s);
  }
  return out.map((o) => ({ ...o, volume: Math.round(o.volume) }));
}

export interface ExercisePoint {
  sessionId: string;
  date: string;
  maxWeight: number | null;
  e1rm: number | null;
  volume: number;
  sets: { weightKg: number | null; reps: number | null; rir: number | null }[];
}

/** Evolución de un ejercicio por sesión, de la más antigua a la más reciente. Solo series completadas. */
export function exerciseHistory(sessions: StatSession[], name: string): ExercisePoint[] {
  const points: ExercisePoint[] = [];
  for (const s of sessions) {
    const ex = s.exercises.find((e) => e.name === name);
    if (!ex) continue;
    const done = ex.sets.filter((x) => x.completed);
    if (!done.length) continue;
    const withWeight = done.filter((x) => x.weightKg != null && x.weightKg > 0 && x.reps != null);
    const e1 = withWeight.map((x) => estimateOneRepMax(x.weightKg as number, x.reps as number)).filter((v): v is number => v != null);
    points.push({
      sessionId: s.id,
      date: dayOf(s.startedAt),
      maxWeight: withWeight.length ? Math.max(...withWeight.map((x) => x.weightKg as number)) : null,
      e1rm: e1.length ? Math.max(...e1) : null,
      volume: Math.round(withWeight.reduce((v, x) => v + (x.weightKg as number) * (x.reps as number), 0) * 100) / 100,
      sets: done.map((x) => ({ weightKg: x.weightKg, reps: x.reps, rir: x.rir })),
    });
  }
  return points.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Todos los nombres de ejercicio que aparecen en el historial, con cuántas sesiones tienen. */
export function exerciseIndex(sessions: StatSession[]): { name: string; muscle: string; count: number }[] {
  const m = new Map<string, { muscle: string; count: number }>();
  for (const s of sessions)
    for (const e of s.exercises) {
      if (!e.sets.some((x) => x.completed)) continue;
      const cur = m.get(e.name) ?? { muscle: e.muscle, count: 0 };
      cur.count++;
      m.set(e.name, cur);
    }
  return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
}

/** Comparación entre dos sesiones para los ejercicios que tienen en común. */
export function compareSessions(a: StatSession, b: StatSession): { name: string; a: ExercisePoint | null; b: ExercisePoint | null }[] {
  const names = [...new Set([...a.exercises, ...b.exercises].map((e) => e.name))];
  return names.map((name) => ({
    name,
    a: exerciseHistory([a], name)[0] ?? null,
    b: exerciseHistory([b], name)[0] ?? null,
  }));
}
