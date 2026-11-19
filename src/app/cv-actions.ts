"use server";

import { revalidatePath } from "next/cache";
import { env } from "@/lib/env";
import { cvSchema } from "@/lib/cv";
import { requireUser } from "@/lib/supabase/server";

/** Guarda el CV del propietario (validado con zod; nada se escribe sin pasar la validación). */
export async function saveCv(json: string) {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return { error: "Sin permiso" };
  let parsed;
  try {
    parsed = cvSchema.safeParse(JSON.parse(json));
  } catch {
    return { error: "Datos no válidos" };
  }
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" · ") };
  const { error } = await ctx.sb.from("cv_profiles").upsert({ user_id: ctx.user.id, data: parsed.data, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  revalidatePath("/cv");
  return { ok: "Guardado" };
}
