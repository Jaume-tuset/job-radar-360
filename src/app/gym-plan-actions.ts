"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";

type Result = { ok: true; id?: string; message?: string } | { ok: false; error: string };

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

function fail(e: unknown): Result {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Datos no válidos." };
  return { ok: false, error: (e as Error).message ?? "Error inesperado." };
}

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida.");
const uuid = z.string().uuid();

/** Asigna un día de rutina a una fecha. Puede haber varios en el mismo día. */
export async function planDay(routineDayId: string, plannedOn: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const did = uuid.parse(routineDayId);
    const on = date.parse(plannedOn);
    const { data: day, error: dErr } = await sb.from("routine_days").select("id, name, routines!inner(name)").eq("id", did).eq("user_id", user.id).maybeSingle();
    if (dErr) throw new Error(dErr.message);
    if (!day) return { ok: false, error: "Ese día de rutina no existe." };
    const routine = day.routines as unknown as { name: string };
    const { data, error } = await sb
      .from("planned_sessions")
      .insert({ user_id: user.id, routine_day_id: did, label: `${routine.name} · ${day.name}`.slice(0, 160), planned_on: on })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/calendario");
    return { ok: true, id: data.id as string, message: "Planificado." };
  } catch (e) {
    return fail(e);
  }
}

/** Reprograma una sesión pendiente a otra fecha. Las sesiones ya realizadas no se mueven. */
export async function movePlanned(id: string, plannedOn: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { data, error } = await sb
      .from("planned_sessions")
      .update({ planned_on: date.parse(plannedOn), updated_at: new Date().toISOString() })
      .eq("id", uuid.parse(id))
      .eq("user_id", user.id)
      .is("session_id", null)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return { ok: false, error: "Solo puedes mover sesiones que aún no has hecho." };
    revalidatePath("/vida/gym/calendario");
    return { ok: true, message: "Sesión reprogramada." };
  } catch (e) {
    return fail(e);
  }
}

/** Marca una sesión pendiente como saltada, o la vuelve a dejar pendiente. */
export async function setSkipped(id: string, skipped: boolean): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { data, error } = await sb
      .from("planned_sessions")
      .update({ status: skipped ? "skipped" : "pending", updated_at: new Date().toISOString() })
      .eq("id", uuid.parse(id))
      .eq("user_id", user.id)
      .is("session_id", null)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return { ok: false, error: "Esa sesión ya se ha hecho o no es tuya." };
    revalidatePath("/vida/gym/calendario");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deletePlanned(id: string): Promise<Result> {
  try {
    const { sb, user } = await owner();
    const { error } = await sb.from("planned_sessions").delete().eq("id", uuid.parse(id)).eq("user_id", user.id).is("session_id", null);
    if (error) throw new Error(error.message);
    revalidatePath("/vida/gym/calendario");
    return { ok: true, message: "Planificación quitada." };
  } catch (e) {
    return fail(e);
  }
}
