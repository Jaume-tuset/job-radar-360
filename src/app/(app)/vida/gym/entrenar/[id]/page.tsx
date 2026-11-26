import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveWorkout, type LiveExercise, type LiveSession } from "@/components/gym/LiveWorkout";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const num = (v: unknown) => (v == null ? null : Number(v));

export default async function SesionEnDirecto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sb, user } = await requireUser();

  const { data: s } = await sb
    .from("workout_sessions")
    .select("id, name, status, started_at, paused_at, paused_seconds, ended_at, notes")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!s) notFound();

  if (s.status !== "in_progress") {
    return (
      <div className="card p-6">
        <h1 className="text-lg font-semibold">{s.name}</h1>
        <p className="mt-2 text-sm text-muted">
          Este entrenamiento {s.status === "completed" ? "ya está guardado" : "fue descartado"}. Lo verás en el historial.
        </p>
        <Link href="/vida/gym/entrenar" className="mt-4 inline-block text-sm underline">Volver a Entrenar</Link>
      </div>
    );
  }

  const [{ data: wes }, { data: library }, { data: history }] = await Promise.all([
    sb
      .from("workout_exercises")
      .select("id, exercise_id, exercise_name, primary_muscle, position, rest_seconds, target_sets, target_reps_min, target_reps_max, target_weight_kg, target_rir, notes, workout_sets(id, position, weight_kg, reps, rir, completed)")
      .eq("session_id", id)
      .eq("user_id", user.id)
      .order("position"),
    sb.from("exercises").select("id, name, primary_muscle").eq("archived", false).order("name"),
    sb
      .from("workout_sessions")
      .select("ended_at, workout_exercises(exercise_name, workout_sets(weight_kg, reps, rir, completed, position))")
      .eq("user_id", user.id)
      .eq("status", "completed")
      .order("ended_at", { ascending: false })
      .limit(30),
  ]);

  // Última vez que se hizo cada ejercicio: series completadas de la sesión más reciente que lo contenga.
  const last = new Map<string, { weightKg: number | null; reps: number | null; rir: number | null }[]>();
  for (const h of history ?? []) {
    for (const we of (h.workout_exercises as unknown as Array<Record<string, unknown>>) ?? []) {
      const name = we.exercise_name as string;
      if (last.has(name)) continue;
      const sets = ((we.workout_sets as unknown as Array<Record<string, unknown>>) ?? [])
        .filter((x) => x.completed)
        .sort((a, b) => Number(a.position) - Number(b.position))
        .map((x) => ({ weightKg: num(x.weight_kg), reps: num(x.reps), rir: num(x.rir) }));
      if (sets.length) last.set(name, sets);
    }
  }

  const session: LiveSession = {
    id: s.id as string,
    name: s.name as string,
    startedAt: s.started_at as string,
    pausedSeconds: Number(s.paused_seconds ?? 0),
    pausedAt: (s.paused_at as string | null) ?? null,
  };
  const exercises: LiveExercise[] = (wes ?? []).map((we) => ({
    id: we.id as string,
    name: we.exercise_name as string,
    muscle: we.primary_muscle as string,
    restSeconds: Number(we.rest_seconds),
    targetSets: num(we.target_sets),
    targetRepsMin: num(we.target_reps_min),
    targetRepsMax: num(we.target_reps_max),
    targetWeightKg: num(we.target_weight_kg),
    targetRir: num(we.target_rir),
    notes: (we.notes as string | null) ?? null,
    sets: ((we.workout_sets as unknown as Array<Record<string, unknown>>) ?? [])
      .sort((a, b) => Number(a.position) - Number(b.position))
      .map((x) => ({
        id: x.id as string,
        weightKg: num(x.weight_kg),
        reps: num(x.reps),
        rir: num(x.rir),
        completed: !!x.completed,
      })),
    last: last.get(we.exercise_name as string) ?? [],
  }));

  return (
    <LiveWorkout
      session={session}
      exercises={exercises}
      library={(library ?? []) as { id: string; name: string; primary_muscle: string }[]}
    />
  );
}
