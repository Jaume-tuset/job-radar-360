"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";
import { FULL_BODY_TEMPLATE } from "@/lib/gym/catalog";
import { exerciseInputSchema, routineStructureSchema, type RoutineStructure } from "@/lib/gym/validation";

type Result = { ok: true; id?: string; message?: string } | { ok: false; error: string };

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

function fail(e: unknown): Result {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Datos no válidos." };
  const msg = (e as Error).message ?? "Error inesperado.";
  if (/duplicate key|exercises_user_name_uq/.test(msg)) return { ok: false, error: "Ya tienes un ejercicio con ese nombre." };
  return { ok: false, error: msg };
}

const exerciseRow = (v: ReturnType<typeof exerciseInputSchema.parse>) => ({
  name: v.name,
  primary_muscle: v.primaryMuscle,
  secondary_muscles: v.secondaryMuscles,
  equipment: v.equipment,
  instructions: v.instructions,
  technical_notes: v.technicalNotes,
  video_url: v.videoUrl,
  default_rest_seconds: v.defaultRestSeconds,
  default_rep_min: v.defaultRepMin,
  default_rep_max: v.defaultRepMax,
  updated_at: new Date().toISOString(),
});

/** Crea un ejercicio personalizado. El catálogo base no se modifica desde aquí. */
export async function createExercise(input: unknown): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const v = exerciseInputSchema.parse(input);
    const { data, error } = await sb.from("exercises").insert({ ...exerciseRow(v), user_id: user.id }).select("id").single();
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/ejercicios");
    return { ok: true, id: data.id, message: "Ejercicio creado." };
  } catch (e) {
    return fail(e);
  }
}

/** Edita un ejercicio personalizado propio. Los del catálogo base son de solo lectura. */
export async function updateExercise(id: string, input: unknown): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const idParsed = z.string().uuid().parse(id);
    const v = exerciseInputSchema.parse(input);
    const { data, error } = await sb.from("exercises").update(exerciseRow(v)).eq("id", idParsed).eq("user_id", user.id).select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return { ok: false, error: "Ese ejercicio no es tuyo o ya no existe." };
    revalidatePath("/vida/gym/ejercicios");
    return { ok: true, message: "Cambios guardados." };
  } catch (e) {
    return fail(e);
  }
}

/** Archiva un ejercicio personalizado: deja de aparecer en la biblioteca, pero el historial se conserva. */
export async function archiveExercise(id: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { error } = await sb.from("exercises").update({ archived: true }).eq("id", z.string().uuid().parse(id)).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/ejercicios");
    return { ok: true, message: "Ejercicio archivado." };
  } catch (e) {
    return fail(e);
  }
}

export async function setFavorite(exerciseId: string, on: boolean): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const eid = z.string().uuid().parse(exerciseId);
    if (on) {
      const { error } = await sb.from("exercise_favorites").upsert({ user_id: user.id, exercise_id: eid });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from("exercise_favorites").delete().eq("user_id", user.id).eq("exercise_id", eid);
      if (error) throw new Error(error.message);
    }
    revalidatePath("/vida/gym/ejercicios");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Inserta días y objetivos de una rutina. Los entrenamientos pasados guardan su propia copia, así que no se alteran. */
async function writeStructure(sb: Awaited<ReturnType<typeof requireUser>>["sb"], routineId: string, userId: string, days: RoutineStructure["days"]) {
  const allIds = days.flatMap((d) => d.exercises.map((e) => e.exerciseId).filter((x): x is string => !!x));
  const canonical = new Map<string, { name: string; primary_muscle: string }>();
  if (allIds.length) {
    const { data, error } = await sb.from("exercises").select("id, name, primary_muscle").in("id", [...new Set(allIds)]);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) canonical.set(r.id, { name: r.name, primary_muscle: r.primary_muscle });
  }
  for (const [i, day] of days.entries()) {
    const { data: dayRow, error: dErr } = await sb
      .from("routine_days")
      .insert({ routine_id: routineId, user_id: userId, position: i + 1, name: day.name })
      .select("id")
      .single();
    if (dErr) throw new Error(dErr.message);
    if (!day.exercises.length) continue;
    const rows = day.exercises.map((e, j) => {
      const c = e.exerciseId ? canonical.get(e.exerciseId) : undefined;
      if (e.exerciseId && !c) throw new Error(`El ejercicio «${e.exerciseName}» ya no está disponible.`);
      return {
        routine_day_id: dayRow.id,
        user_id: userId,
        exercise_id: e.exerciseId,
        // El nombre y el músculo se toman de la base de datos para que no se puedan falsear desde el cliente.
        exercise_name: c?.name ?? e.exerciseName,
        primary_muscle: c?.primary_muscle ?? e.primaryMuscle,
        position: j + 1,
        target_sets: e.targetSets,
        target_reps_min: e.targetRepsMin,
        target_reps_max: e.targetRepsMax,
        target_weight_kg: e.targetWeightKg,
        target_rir: e.targetRir,
        rest_seconds: e.restSeconds,
        notes: e.notes,
      };
    });
    const { error: eErr } = await sb.from("routine_exercises").insert(rows);
    if (eErr) throw new Error(eErr.message);
  }
}

export async function createRoutine(input: { name: string; fromTemplate: boolean }): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const name = z.string().trim().min(1, "Pon un nombre a la rutina.").max(120).parse(input.name);
    // Antes de crear nada: si la plantilla no encaja con la biblioteca, no queda una rutina vacía a medias.
    let days: RoutineStructure["days"] = [];
    if (input.fromTemplate) {
      const names = FULL_BODY_TEMPLATE.days.flatMap((d) => [...d.exercises]);
      const { data: lib, error: lErr } = await sb.from("exercises").select("id, name, primary_muscle").in("name", names);
      if (lErr) throw new Error(lErr.message);
      const byName = new Map((lib ?? []).map((r) => [r.name, r]));
      const missing = names.filter((n) => !byName.has(n));
      if (missing.length) throw new Error(`Faltan en la biblioteca: ${missing.join(", ")}.`);
      days = FULL_BODY_TEMPLATE.days.map((d) => ({
        name: d.name,
        exercises: d.exercises.map((n) => {
          const r = byName.get(n)!;
          return {
            exerciseId: r.id,
            exerciseName: r.name,
            primaryMuscle: r.primary_muscle as RoutineStructure["days"][number]["exercises"][number]["primaryMuscle"],
            targetSets: 3,
            targetRepsMin: 8,
            targetRepsMax: 12,
            targetWeightKg: null,
            targetRir: 2,
            restSeconds: 120,
            notes: null,
          };
        }),
      }));
    }
    const { data, error } = await sb.from("routines").insert({ user_id: user.id, name }).select("id").single();
    if (error) throw new Error(error.message);
    if (days.length) await writeStructure(sb, data.id, user.id, days);
    revalidatePath("/vida/gym/rutinas");
    return { ok: true, id: data.id, message: "Rutina creada." };
  } catch (e) {
    return fail(e);
  }
}

/** Guarda nombre, descripción y estructura completa de la rutina. */
export async function saveRoutine(routineId: string, input: unknown): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const rid = z.string().uuid().parse(routineId);
    const v = routineStructureSchema.parse(input);
    const { data: own, error: oErr } = await sb.from("routines").select("id").eq("id", rid).eq("user_id", user.id).maybeSingle();
    if (oErr) throw new Error(oErr.message);
    if (!own) return { ok: false, error: "Esa rutina no existe o no es tuya." };
    const { error: uErr } = await sb.from("routines").update({ name: v.name, description: v.description, updated_at: new Date().toISOString() }).eq("id", rid);
    if (uErr) throw new Error(uErr.message);
    const { error: dErr } = await sb.from("routine_days").delete().eq("routine_id", rid);
    if (dErr) throw new Error(dErr.message);
    await writeStructure(sb, rid, user.id, v.days);
    revalidatePath(`/vida/gym/rutinas/${rid}`);
    revalidatePath("/vida/gym/rutinas");
    return { ok: true, message: "Rutina guardada." };
  } catch (e) {
    return fail(e);
  }
}

/** Crea una versión: copia completa de la rutina, enlazada a la original. */
export async function duplicateRoutine(routineId: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const rid = z.string().uuid().parse(routineId);
    const { data: src, error: sErr } = await sb.from("routines").select("id, name, description").eq("id", rid).eq("user_id", user.id).maybeSingle();
    if (sErr) throw new Error(sErr.message);
    if (!src) return { ok: false, error: "Esa rutina no existe o no es tuya." };
    const { data: days, error: dErr } = await sb.from("routine_days").select("name, position, routine_exercises(exercise_id, exercise_name, primary_muscle, position, target_sets, target_reps_min, target_reps_max, target_weight_kg, target_rir, rest_seconds, notes)").eq("routine_id", rid).order("position");
    if (dErr) throw new Error(dErr.message);
    const { data: created, error: cErr } = await sb
      .from("routines")
      .insert({ user_id: user.id, name: `${src.name} (versión)`.slice(0, 120), description: src.description, version_of: src.id })
      .select("id")
      .single();
    if (cErr) throw new Error(cErr.message);
    const structure = {
      name: `${src.name} (versión)`,
      description: src.description,
      days: (days ?? []).map((d) => ({
        name: d.name,
        exercises: [...(d.routine_exercises as unknown as Array<Record<string, unknown>>)].sort((a, b) => Number(a.position) - Number(b.position)).map((e) => ({
          exerciseId: (e.exercise_id as string | null) ?? null,
          exerciseName: e.exercise_name as string,
          primaryMuscle: e.primary_muscle as string,
          targetSets: Number(e.target_sets),
          targetRepsMin: Number(e.target_reps_min),
          targetRepsMax: Number(e.target_reps_max),
          targetWeightKg: e.target_weight_kg == null ? null : Number(e.target_weight_kg),
          targetRir: e.target_rir == null ? null : Number(e.target_rir),
          restSeconds: Number(e.rest_seconds),
          notes: (e.notes as string | null) ?? null,
        })),
      })),
    };
    await writeStructure(sb, created.id, user.id, routineStructureSchema.parse(structure).days);
    revalidatePath("/vida/gym/rutinas");
    return { ok: true, id: created.id, message: "Versión creada." };
  } catch (e) {
    return fail(e);
  }
}

export async function archiveRoutine(routineId: string, archived: boolean): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { error } = await sb.from("routines").update({ archived }).eq("id", z.string().uuid().parse(routineId)).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/rutinas");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Borra la rutina. Las sesiones realizadas con ella siguen existiendo (su copia queda guardada). */
export async function deleteRoutine(routineId: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { error } = await sb.from("routines").delete().eq("id", z.string().uuid().parse(routineId)).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/rutinas");
    return { ok: true, message: "Rutina borrada." };
  } catch (e) {
    return fail(e);
  }
}
