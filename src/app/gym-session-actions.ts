"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";
import { newRecords, sessionRecords } from "@/lib/gym/session";
import type { SetResult } from "@/lib/gym/metrics";

type Result = { ok: true; id?: string; message?: string } | { ok: false; error: string };
type Sb = Awaited<ReturnType<typeof requireUser>>["sb"];

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

function fail(e: unknown): Result {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Datos no válidos." };
  return { ok: false, error: (e as Error).message ?? "Error inesperado." };
}

const uuid = z.string().uuid();

/** Carga la sesión propia. Si no está en curso, las modificaciones se rechazan para no tocar el historial. */
async function openSession(sb: Sb, sessionId: string, userId: string) {
  const { data, error } = await sb.from("workout_sessions").select("id, status, paused_at, paused_seconds").eq("id", sessionId).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Ese entrenamiento no existe o no es tuyo.");
  if (data.status !== "in_progress") throw new Error("Este entrenamiento ya está cerrado.");
  return data;
}

async function ownWorkoutExercise(sb: Sb, weId: string, userId: string) {
  const { data, error } = await sb.from("workout_exercises").select("id, session_id").eq("id", weId).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Ese ejercicio no existe o no es tuyo.");
  await openSession(sb, data.session_id as string, userId);
  return data;
}

async function ownSet(sb: Sb, setId: string, userId: string) {
  const { data, error } = await sb.from("workout_sets").select("id, workout_exercise_id, position").eq("id", setId).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Esa serie no existe o no es tuya.");
  const we = await ownWorkoutExercise(sb, data.workout_exercise_id as string, userId);
  return { ...data, session_id: we.session_id as string };
}

async function nextPosition(sb: Sb, table: "workout_exercises" | "workout_sets", filterCol: string, filterVal: string) {
  const { data, error } = await sb.from(table).select("position").eq(filterCol, filterVal).order("position", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  return ((data?.[0]?.position as number | undefined) ?? 0) + 1;
}

async function insertEmptySets(sb: Sb, weId: string, userId: string, count: number, weightKg: number | null) {
  const rows = Array.from({ length: count }, (_, i) => ({ workout_exercise_id: weId, user_id: userId, position: i + 1, weight_kg: weightKg, reps: null, rir: null, completed: false }));
  if (!rows.length) return;
  const { error } = await sb.from("workout_sets").insert(rows);
  if (error) throw new Error(error.message);
}

/**
 * Inicia un entrenamiento. Si ya hay uno en curso, devuelve ese (así un recargo o doble clic no crea dos sesiones).
 * Con un día de rutina, copia los ejercicios y sus objetivos: después editar la rutina no cambia esta sesión.
 */
export async function startSession(input: { routineDayId?: string | null; plannedId?: string | null }): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { data: active, error: aErr } = await sb.from("workout_sessions").select("id").eq("user_id", user.id).eq("status", "in_progress").limit(1);
    if (aErr) throw new Error(aErr.message);
    if (active?.length) return { ok: true, id: active[0].id as string, message: "Ya tienes un entrenamiento en curso." };

    let name = "Entrenamiento libre";
    let routineId: string | null = null;
    let dayId: string | null = null;
    let plan: Array<Record<string, unknown>> = [];
    if (input.routineDayId) {
      const did = uuid.parse(input.routineDayId);
      const { data: day, error: dErr } = await sb
        .from("routine_days")
        .select("id, name, routine_id, routines!inner(id, name, user_id), routine_exercises(exercise_id, exercise_name, primary_muscle, position, target_sets, target_reps_min, target_reps_max, target_weight_kg, target_rir, rest_seconds, notes)")
        .eq("id", did)
        .eq("user_id", user.id)
        .maybeSingle();
      if (dErr) throw new Error(dErr.message);
      if (!day) throw new Error("Ese día de rutina no existe.");
      const routine = day.routines as unknown as { id: string; name: string };
      name = `${routine.name} · ${day.name}`;
      routineId = routine.id;
      dayId = day.id as string;
      plan = [...((day.routine_exercises as unknown as Array<Record<string, unknown>>) ?? [])].sort((a, b) => Number(a.position) - Number(b.position));
      if (!plan.length) throw new Error("Ese día no tiene ejercicios todavía. Añádelos en Mis rutinas.");
    }

    const { data: session, error: sErr } = await sb
      .from("workout_sessions")
      .insert({ user_id: user.id, routine_id: routineId, routine_day_id: dayId, name, status: "in_progress", started_at: new Date().toISOString() })
      .select("id")
      .single();
    if (sErr) throw new Error(sErr.message);
    if (input.plannedId) {
      // Enlaza la sesión planificada con la real: así cuenta como cumplida al terminarla.
      const { error: lErr } = await sb
        .from("planned_sessions")
        .update({ session_id: session.id, updated_at: new Date().toISOString() })
        .eq("id", uuid.parse(input.plannedId))
        .eq("user_id", user.id)
        .is("session_id", null);
      if (lErr) throw new Error(lErr.message);
    }

    for (const [i, p] of plan.entries()) {
      const targetSets = Number(p.target_sets);
      const { data: we, error: wErr } = await sb
        .from("workout_exercises")
        .insert({
          session_id: session.id,
          user_id: user.id,
          exercise_id: (p.exercise_id as string | null) ?? null,
          exercise_name: p.exercise_name,
          primary_muscle: p.primary_muscle,
          position: i + 1,
          rest_seconds: Number(p.rest_seconds),
          target_sets: targetSets,
          target_reps_min: Number(p.target_reps_min),
          target_reps_max: Number(p.target_reps_max),
          target_weight_kg: p.target_weight_kg == null ? null : Number(p.target_weight_kg),
          target_rir: p.target_rir == null ? null : Number(p.target_rir),
          notes: p.notes ?? null,
        })
        .select("id")
        .single();
      if (wErr) throw new Error(wErr.message);
      await insertEmptySets(sb, we.id as string, user.id, targetSets, p.target_weight_kg == null ? null : Number(p.target_weight_kg));
    }
    revalidatePath("/vida/gym/entrenar");
    return { ok: true, id: session.id as string, message: "Entrenamiento iniciado." };
  } catch (e) {
    return fail(e);
  }
}

/** Registra peso, repeticiones y RIR de una serie, y la marca como completada o no. */
export async function updateSet(
  setId: string,
  input: { weightKg: number | null; reps: number | null; rir: number | null; completed: boolean },
): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const sid = uuid.parse(setId);
    const v = z
      .object({
        weightKg: z.number().min(0).max(1000).nullable(),
        reps: z.number().int().min(0).max(999).nullable(),
        rir: z.number().int().min(0).max(10).nullable(),
        completed: z.boolean(),
      })
      .parse(input);
    await ownSet(sb, sid, user.id);
    if (v.completed && (v.reps == null || v.reps < 1)) return { ok: false, error: "Indica las repeticiones antes de marcar la serie." };
    const { error } = await sb
      .from("workout_sets")
      .update({ weight_kg: v.weightKg, reps: v.reps, rir: v.rir, completed: v.completed, completed_at: v.completed ? new Date().toISOString() : null })
      .eq("id", sid)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function addSet(workoutExerciseId: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const weId = uuid.parse(workoutExerciseId);
    await ownWorkoutExercise(sb, weId, user.id);
    const position = await nextPosition(sb, "workout_sets", "workout_exercise_id", weId);
    // Por defecto, la serie nueva copia el peso de la anterior (lo habitual al subir o mantener carga).
    const { data: prev } = await sb.from("workout_sets").select("weight_kg").eq("workout_exercise_id", weId).order("position", { ascending: false }).limit(1);
    const { error } = await sb.from("workout_sets").insert({ workout_exercise_id: weId, user_id: user.id, position, weight_kg: prev?.[0]?.weight_kg ?? null, reps: null, rir: null, completed: false });
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeSet(setId: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    await ownSet(sb, uuid.parse(setId), user.id);
    const { error } = await sb.from("workout_sets").delete().eq("id", setId).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setRest(workoutExerciseId: string, seconds: number): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const weId = uuid.parse(workoutExerciseId);
    const s = z.number().int().min(0).max(1800).parse(seconds);
    await ownWorkoutExercise(sb, weId, user.id);
    const { error } = await sb.from("workout_exercises").update({ rest_seconds: s }).eq("id", weId).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Añade un ejercicio durante el entrenamiento, con 3 series vacías y los valores por defecto de la biblioteca. */
export async function addExerciseToSession(sessionId: string, exerciseId: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const sid = uuid.parse(sessionId);
    const eid = uuid.parse(exerciseId);
    await openSession(sb, sid, user.id);
    const { data: ex, error: eErr } = await sb.from("exercises").select("id, name, primary_muscle, default_rest_seconds, default_rep_min, default_rep_max").eq("id", eid).maybeSingle();
    if (eErr) throw new Error(eErr.message);
    if (!ex) throw new Error("Ese ejercicio no está en la biblioteca.");
    const position = await nextPosition(sb, "workout_exercises", "session_id", sid);
    const { data: we, error } = await sb
      .from("workout_exercises")
      .insert({
        session_id: sid,
        user_id: user.id,
        exercise_id: ex.id,
        exercise_name: ex.name,
        primary_muscle: ex.primary_muscle,
        position,
        rest_seconds: ex.default_rest_seconds ?? 120,
        target_sets: 3,
        target_reps_min: ex.default_rep_min ?? 8,
        target_reps_max: ex.default_rep_max ?? 12,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await insertEmptySets(sb, we.id as string, user.id, 3, null);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeWorkoutExercise(workoutExerciseId: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const weId = uuid.parse(workoutExerciseId);
    await ownWorkoutExercise(sb, weId, user.id);
    const { error } = await sb.from("workout_exercises").delete().eq("id", weId).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Pausa o reanuda el cronómetro. El tiempo de pausa se descuenta del total. */
export async function setPaused(sessionId: string, paused: boolean): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const sid = uuid.parse(sessionId);
    const s = await openSession(sb, sid, user.id);
    const now = new Date();
    if (paused) {
      if (s.paused_at) return { ok: true };
      const { error } = await sb.from("workout_sessions").update({ paused_at: now.toISOString() }).eq("id", sid).eq("user_id", user.id);
      if (error) throw new Error(error.message);
    } else {
      if (!s.paused_at) return { ok: true };
      const extra = Math.max(0, Math.round((now.getTime() - Date.parse(s.paused_at as string)) / 1000));
      const { error } = await sb
        .from("workout_sessions")
        .update({ paused_at: null, paused_seconds: Number(s.paused_seconds) + extra })
        .eq("id", sid)
        .eq("user_id", user.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Finaliza y guarda la sesión. Calcula los récords nuevos contra los ya guardados.
 * Las series no completadas no cuentan para récords ni volumen.
 */
export async function finishSession(sessionId: string, notes: string | null): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const sid = uuid.parse(sessionId);
    const s = await openSession(sb, sid, user.id);
    const now = new Date();
    const pausedExtra = s.paused_at ? Math.max(0, Math.round((now.getTime() - Date.parse(s.paused_at as string)) / 1000)) : 0;

    const { data: wes, error: wErr } = await sb
      .from("workout_exercises")
      .select("id, exercise_id, exercise_name, workout_sets(weight_kg, reps, rir, completed)")
      .eq("session_id", sid)
      .eq("user_id", user.id);
    if (wErr) throw new Error(wErr.message);

    const exercises = (wes ?? []).map((we) => ({
      name: we.exercise_name as string,
      exerciseId: (we.exercise_id as string | null) ?? null,
      sets: ((we.workout_sets as unknown as Array<Record<string, unknown>>) ?? []).map(
        (x): SetResult => ({
          weightKg: x.weight_kg == null ? null : Number(x.weight_kg),
          reps: x.reps == null ? null : Number(x.reps),
          rir: x.rir == null ? null : Number(x.rir),
          completed: !!x.completed,
        }),
      ),
    }));

    const candidates = sessionRecords(exercises);
    const names = [...new Set(candidates.map((c) => c.exerciseName))];
    const previous = new Map<string, number>();
    if (names.length) {
      const { data: prev, error: pErr } = await sb.from("personal_records").select("exercise_name, kind, value").eq("user_id", user.id).in("exercise_name", names);
      if (pErr) throw new Error(pErr.message);
      for (const p of prev ?? []) {
        const k = `${p.exercise_name}|${p.kind}`;
        previous.set(k, Math.max(previous.get(k) ?? 0, Number(p.value)));
      }
    }
    const fresh = newRecords(candidates, previous);
    if (fresh.length) {
      const exerciseIdByName = new Map(exercises.filter((e) => e.exerciseId).map((e) => [e.name, e.exerciseId]));
      const { error: rErr } = await sb.from("personal_records").insert(
        fresh.map((r) => ({
          user_id: user.id,
          exercise_id: exerciseIdByName.get(r.exerciseName) ?? null,
          exercise_name: r.exerciseName,
          kind: r.kind,
          value: r.value,
          reps: r.reps,
          weight_kg: r.weightKg,
          session_id: sid,
          achieved_on: now.toISOString().slice(0, 10),
        })),
      );
      if (rErr) throw new Error(rErr.message);
    }

    const { error } = await sb
      .from("workout_sessions")
      .update({ status: "completed", ended_at: now.toISOString(), paused_at: null, paused_seconds: Number(s.paused_seconds) + pausedExtra, notes: notes?.trim() ? notes.trim().slice(0, 1000) : null })
      .eq("id", sid)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym");
    return { ok: true, id: sid, message: fresh.length ? `Entrenamiento guardado. ${fresh.length} récord${fresh.length === 1 ? "" : "es"} nuevo${fresh.length === 1 ? "" : "s"}.` : "Entrenamiento guardado." };
  } catch (e) {
    return fail(e);
  }
}

/** Descarta un entrenamiento en curso. Queda marcado como descartado, no se borra sin rastro. */
export async function discardSession(sessionId: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const sid = uuid.parse(sessionId);
    await openSession(sb, sid, user.id);
    const { error } = await sb.from("workout_sessions").update({ status: "discarded", ended_at: new Date().toISOString(), paused_at: null }).eq("id", sid).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/entrenar");
    return { ok: true, message: "Entrenamiento descartado." };
  } catch (e) {
    return fail(e);
  }
}
