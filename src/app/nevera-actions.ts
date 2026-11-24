"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { parseLines } from "@/lib/pantry";
import { requireUser } from "@/lib/supabase/server";

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

/** Añade productos desde el texto pegado (una línea por producto). */
export async function addPantryLines(_: unknown, form: FormData) {
  try {
    const { sb, user } = await owner();
    const rows = parseLines(String(form.get("lines") ?? "")).slice(0, 200);
    if (!rows.length) return { error: "No he encontrado productos en el texto." };
    const { error } = await sb.from("pantry_items").insert(rows.map((r) => ({ ...r, user_id: user.id })));
    if (error) return { error: error.message };
    revalidatePath("/nevera");
    return { ok: `Añadidos ${rows.length} productos.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function adjustQuantity(id: number, delta: number) {
  const { sb, user } = await owner();
  const uid = z.number().int().parse(id);
  const { data } = await sb.from("pantry_items").select("quantity").eq("id", uid).eq("user_id", user.id).maybeSingle();
  if (!data) return;
  const next = Math.max(0, Number(data.quantity) + delta);
  await sb.from("pantry_items").update({ quantity: next, updated_at: new Date().toISOString() }).eq("id", uid).eq("user_id", user.id);
  revalidatePath("/nevera");
}

export async function removePantryItem(id: number) {
  const { sb, user } = await owner();
  await sb.from("pantry_items").delete().eq("id", z.number().int().parse(id)).eq("user_id", user.id);
  revalidatePath("/nevera");
}

/** Registra una foto subida al bucket privado y la asocia a un producto nuevo. */
export async function attachPhoto(path: string, name: string) {
  const { sb, user } = await owner();
  if (!path.startsWith(`${user.id}/`)) throw new Error("Ruta no válida");
  const { error } = await sb.from("pantry_items").insert({ user_id: user.id, name: z.string().trim().min(1).max(120).parse(name), quantity: 1, unit: "ud", min_qty: 1, photo_path: path });
  if (error) throw new Error(error.message);
  revalidatePath("/nevera");
}

/** Lee la foto subida con Gemini y devuelve los productos detectados (sin guardar nada todavía). */
export async function analyzePantryPhoto(path: string) {
  const { sb, user } = await owner();
  if (!path.startsWith(`${user.id}/`)) return { error: "Ruta no válida" };
  const { analyzePhoto } = await import("@/lib/gemini");
  const { data, error } = await sb.storage.from("nevera").download(path);
  if (error || !data) return { error: "No se pudo leer la foto" };
  const buf = Buffer.from(await data.arrayBuffer());
  try {
    const items = await analyzePhoto(buf.toString("base64"), data.type || "image/jpeg");
    return { items };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Guarda los productos que has revisado tras el análisis. */
export async function savePantryItems(items: { name: string; quantity: number; unit: string; expires_on: string | null; path?: string }[], is_fixed: boolean) {
  const { sb, user } = await owner();
  const rows = items.slice(0, 50).map((i) => ({
    user_id: user.id,
    name: z.string().trim().min(1).max(120).parse(i.name),
    quantity: z.number().min(0).max(9999).parse(i.quantity),
    unit: z.string().max(20).parse(i.unit || "ud"),
    min_qty: 1,
    expires_on: i.expires_on || null,
    is_fixed,
    photo_path: i.path ?? null,
  }));
  const { error } = await sb.from("pantry_items").insert(rows);
  if (error) return { error: error.message };
  revalidatePath("/nevera");
  return { ok: `Guardados ${rows.length} productos.` };
}
