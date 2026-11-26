"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";

type Result = { ok: true; id?: string; message?: string; url?: string } | { ok: false; error: string };

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

function fail(e: unknown): Result {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Datos no válidos." };
  return { ok: false, error: (e as Error).message ?? "Error inesperado." };
}

const num = (max: number, min: number) => z.number().min(min).max(max).nullable();
const measurementSchema = z.object({
  measuredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida."),
  weightKg: num(400, 20),
  heightCm: num(250, 80),
  waistCm: num(250, 30),
  chestCm: num(250, 30),
  hipCm: num(250, 30),
  armCm: num(100, 10),
  thighCm: num(150, 20),
  notes: z.string().trim().max(500).nullable(),
});

export async function saveMeasurement(input: unknown): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const v = measurementSchema.parse(input);
    if (v.weightKg == null && v.waistCm == null && v.chestCm == null && v.hipCm == null && v.armCm == null && v.thighCm == null && v.heightCm == null)
      return { ok: false, error: "Anota al menos una medida." };
    const { data, error } = await sb
      .from("body_measurements")
      .insert({
        user_id: user.id,
        measured_on: v.measuredOn,
        weight_kg: v.weightKg,
        height_cm: v.heightCm,
        waist_cm: v.waistCm,
        chest_cm: v.chestCm,
        hip_cm: v.hipCm,
        arm_cm: v.armCm,
        thigh_cm: v.thighCm,
        notes: v.notes || null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/evolucion");
    return { ok: true, id: data.id as string, message: "Medidas guardadas." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteMeasurement(id: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const mid = z.string().uuid().parse(id);
    // Las fotos asociadas se quedan (el enlace pasa a null): no se borran sin que lo pidas.
    const { error } = await sb.from("body_measurements").delete().eq("id", mid).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/evolucion");
    return { ok: true, message: "Medición borrada." };
  } catch (e) {
    return fail(e);
  }
}

/** Registra una foto ya subida al bucket privado. La ruta debe estar dentro de la carpeta del usuario. */
export async function registerPhoto(input: { path: string; takenOn: string; measurementId: string | null }): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const takenOn = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(input.takenOn);
    const path = z.string().max(300).parse(input.path);
    if (!path.startsWith(`${user.id}/`) || path.includes("..")) return { ok: false, error: "Ruta de foto no válida." };
    const mid = input.measurementId ? z.string().uuid().parse(input.measurementId) : null;
    const { data, error } = await sb.from("progress_photos").insert({ user_id: user.id, taken_on: takenOn, storage_path: path, measurement_id: mid }).select("id").single();
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/evolucion");
    return { ok: true, id: data.id as string, message: "Foto guardada." };
  } catch (e) {
    return fail(e);
  }
}

/** Enlace temporal (60 s) para ver una foto propia. Nunca es público. */
export async function photoUrl(id: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { data: row, error } = await sb.from("progress_photos").select("storage_path").eq("id", z.string().uuid().parse(id)).eq("user_id", user.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return { ok: false, error: "Esa foto no existe." };
    const { data, error: sErr } = await sb.storage.from("progreso").createSignedUrl(row.storage_path as string, 60);
    if (sErr || !data) throw new Error(sErr?.message ?? "No se pudo abrir la foto.");
    return { ok: true, url: data.signedUrl };
  } catch (e) {
    return fail(e);
  }
}

export async function deletePhoto(id: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const pid = z.string().uuid().parse(id);
    const { data: row, error } = await sb.from("progress_photos").select("storage_path").eq("id", pid).eq("user_id", user.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return { ok: false, error: "Esa foto no existe." };
    const { error: sErr } = await sb.storage.from("progreso").remove([row.storage_path as string]);
    if (sErr) throw new Error(sErr.message);
    const { error: dErr } = await sb.from("progress_photos").delete().eq("id", pid).eq("user_id", user.id);
    if (dErr) throw new Error(dErr.message);
    revalidatePath("/vida/gym/evolucion");
    return { ok: true, message: "Foto borrada." };
  } catch (e) {
    return fail(e);
  }
}
