"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

export async function addGymLog(_: unknown, form: FormData) {
  try {
    const { sb, user } = await owner();
    const n = (k: string) => (form.get(k) ? Number(form.get(k)) : null);
    const p = z
      .object({ exercise: z.string().trim().min(1).max(120), date: z.string().optional(), sets: z.number().int().min(1).max(99).nullable(), reps: z.number().int().min(1).max(999).nullable(), weight: z.number().min(0).max(999).nullable(), notes: z.string().max(300).optional() })
      .parse({ exercise: form.get("exercise"), date: form.get("date") || undefined, sets: n("sets"), reps: n("reps"), weight: n("weight"), notes: form.get("notes") || undefined });
    const { error } = await sb.from("gym_logs").insert({ user_id: user.id, logged_on: p.date || new Date().toISOString().slice(0, 10), exercise: p.exercise, sets: p.sets, reps: p.reps, weight_kg: p.weight, notes: p.notes || null });
    if (error) return { error: error.message };
    revalidatePath("/vida/gym");
    return { ok: "Anotado" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function deleteGymLog(id: number) {
  const { sb, user } = await owner();
  await sb.from("gym_logs").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/vida/gym");
}
