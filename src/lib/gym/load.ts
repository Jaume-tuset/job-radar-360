import type { SupabaseClient } from "@supabase/supabase-js";
import type { StatSession } from "./stats";

/** Carga las sesiones terminadas del usuario con sus ejercicios y series, en formato de estadísticas. */
export async function loadCompletedSessions(sb: SupabaseClient, userId: string, limit = 500): Promise<StatSession[]> {
  const { data, error } = await sb
    .from("workout_sessions")
    .select("id, name, started_at, ended_at, paused_seconds, workout_exercises(exercise_name, primary_muscle, position, workout_sets(position, weight_kg, reps, rir, completed))")
    .eq("user_id", userId)
    .eq("status", "completed")
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map((s) => {
    const start = Date.parse(s.started_at as string);
    const end = s.ended_at ? Date.parse(s.ended_at as string) : start;
    const duration = Math.max(0, Math.round((end - start) / 1000) - Number(s.paused_seconds ?? 0));
    const exes = [...((s.workout_exercises as unknown as Array<Record<string, unknown>>) ?? [])].sort((a, b) => Number(a.position) - Number(b.position));
    return {
      id: s.id as string,
      name: s.name as string,
      startedAt: s.started_at as string,
      durationSeconds: duration,
      exercises: exes.map((e) => ({
        name: e.exercise_name as string,
        muscle: e.primary_muscle as string,
        sets: [...((e.workout_sets as unknown as Array<Record<string, unknown>>) ?? [])]
          .sort((a, b) => Number(a.position) - Number(b.position))
          .map((x) => ({
            weightKg: x.weight_kg == null ? null : Number(x.weight_kg),
            reps: x.reps == null ? null : Number(x.reps),
            rir: x.rir == null ? null : Number(x.rir),
            completed: !!x.completed,
          })),
      })),
    };
  });
}
