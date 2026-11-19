"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { ROUTES } from "@/lib/goal-routes";
import { requireUser } from "@/lib/supabase/server";

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

const goalSchema = z.object({
  title: z.string().trim().min(3).max(120),
  area: z.string().min(1).max(20),
  target: z.string().max(120).optional(),
  deadline: z.string().optional(),
  why: z.string().max(500).optional(),
});

/** Crea un objetivo con la ruta base de su área. Puedes editar los pasos después. */
export async function createGoal(_: unknown, form: FormData) {
  try {
    const { sb, user } = await owner();
    const p = goalSchema.parse({
      title: form.get("title"),
      area: form.get("area"),
      target: form.get("target") || undefined,
      deadline: form.get("deadline") || undefined,
      why: form.get("why") || undefined,
    });
    const { data: goal, error } = await sb
      .from("goals")
      .insert({ user_id: user.id, title: p.title, area: p.area, target: p.target || null, deadline: p.deadline || null, why: p.why || null })
      .select("id")
      .single();
    if (error || !goal) return { error: error?.message ?? "No se pudo crear" };
    const steps = (ROUTES[p.area] ?? ROUTES.otro).map((s, i) => ({ goal_id: goal.id, user_id: user.id, position: i + 1, title: s.title, explanation: s.explanation }));
    const { error: e2 } = await sb.from("goal_steps").insert(steps);
    if (e2) return { error: e2.message };
    revalidatePath("/objetivos");
    return { ok: "Objetivo creado con su ruta. Marca cada paso cuando lo completes." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function toggleStep(id: number, done: boolean) {
  const { sb, user } = await owner();
  await sb.from("goal_steps").update({ done, done_at: done ? new Date().toISOString() : null }).eq("id", id).eq("user_id", user.id);
  await sb.from("goals").update({ updated_at: new Date().toISOString() }).eq("user_id", user.id).eq("id", (await sb.from("goal_steps").select("goal_id").eq("id", id).single()).data?.goal_id ?? -1);
  revalidatePath("/objetivos");
}

export async function setGoalStatus(id: number, status: "activo" | "completado") {
  const { sb, user } = await owner();
  await sb.from("goals").update({ status }).eq("id", id).eq("user_id", user.id);
  revalidatePath("/objetivos");
}

export async function deleteGoal(id: number) {
  const { sb, user } = await owner();
  await sb.from("goals").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/objetivos");
}

/** Edita la descripción, la meta y el plazo de un objetivo. */
export async function updateGoal(id: number, _: unknown, form: FormData) {
  try {
    const { sb, user } = await owner();
    const why = String(form.get("why") ?? "").slice(0, 500);
    const target = String(form.get("target") ?? "").slice(0, 120);
    const deadline = String(form.get("deadline") ?? "");
    const { error } = await sb
      .from("goals")
      .update({ why: why || null, target: target || null, deadline: deadline || null, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { error: error.message };
    revalidatePath(`/objetivos/${id}`);
    return { ok: "Guardado" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
