"use server";

import { createHash } from "node:crypto";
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

const MAX_BYTES = 5 * 1024 * 1024;

/** Añade productos desde el texto pegado (una línea por producto). */
export async function addPantryLines(_: unknown, form: FormData) {
  try {
    const { sb, user } = await owner();
    const rows = parseLines(String(form.get("lines") ?? "")).slice(0, 200);
    if (!rows.length) return { error: "No he encontrado productos en el texto." };
    const { error } = await sb.from("pantry_items").insert(rows.map((r) => ({ ...r, user_id: user.id, date_type: r.expires_on ? "caducidad" : null, needs_confirmation: false })));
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
  const { data } = await sb.from("pantry_items").select("quantity, name").eq("id", uid).eq("user_id", user.id).maybeSingle();
  if (!data) return;
  const next = Math.max(0, Number(data.quantity) + delta);
  await sb.from("pantry_items").update({ quantity: next, updated_at: new Date().toISOString() }).eq("id", uid).eq("user_id", user.id);
  await sb.from("pantry_history").insert({ user_id: user.id, item_id: uid, action: next === 0 ? "consumido" : "modificado", previous: { quantity: Number(data.quantity) }, new: { quantity: next } });
  revalidatePath("/nevera");
}

export async function removePantryItem(id: number) {
  const { sb, user } = await owner();
  const uid = z.number().int().parse(id);
  const { data } = await sb.from("pantry_items").select("name, quantity, expires_on").eq("id", uid).eq("user_id", user.id).maybeSingle();
  await sb.from("pantry_history").insert({ user_id: user.id, item_id: uid, action: "eliminado", previous: data ?? null, new: null });
  await sb.from("pantry_items").delete().eq("id", uid).eq("user_id", user.id);
  revalidatePath("/nevera");
}

/** Analiza una foto subida: duplicados, cuota, original, recortes por producto. No guarda productos todavía. */
export async function analyzePantryPhoto(path: string, force = false) {
  const { sb, user } = await owner();
  if (!path.startsWith(`${user.id}/`)) return { error: "Ruta no válida" };

  const { data: blob, error: dlErr } = await sb.storage.from("nevera").download(path);
  if (dlErr || !blob) return { error: "No se pudo leer la foto" };
  if (blob.size > MAX_BYTES) return { error: "La foto pasa de 5 MB." };
  if (!/^image\/(jpeg|png|webp)$/.test(blob.type)) return { error: "Formato no admitido. Usa JPG, PNG o WebP." };
  const buf = Buffer.from(await blob.arrayBuffer());
  const hash = createHash("sha256").update(buf).digest("hex");

  // Aviso de duplicados: no bloquea, pero el usuario puede repetir el análisis si lo pide.
  if (!force) {
    const { data: dup } = await sb.from("scan_history").select("id, created_at").eq("photo_hash", hash).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (dup) return { duplicate: true, previousAt: dup.created_at as string };
  }

  const { data: quota, error: qErr } = await sb.rpc("consume_ai_quota");
  if (qErr) return { error: "No se pudo comprobar la cuota de IA." };
  const q = quota as { ok: boolean; reason?: string; limit?: number };
  if (!q.ok) {
    const msg = q.reason === "user_limit" ? `Has alcanzado tu límite de ${q.limit ?? 5} análisis de hoy. Puedes añadir productos a mano; mañana vuelve a estar disponible.` : "El servicio de análisis ha llegado al límite de hoy. Puedes añadir productos a mano.";
    return { error: msg, quotaExceeded: true };
  }

  const { data: slot } = await sb.rpc("acquire_ai_slot");
  if (!slot) {
    await sb.rpc("refund_ai_quota");
    return { error: "Ya hay un análisis en curso. Espera a que termine." };
  }

  const { data: scan, error: sErr } = await sb.from("scan_history").insert({ user_id: user.id, photo_hash: hash, scan_status: "pending" }).select("id").single();
  if (sErr || !scan) {
    await sb.rpc("release_ai_slot");
    await sb.rpc("refund_ai_quota");
    return { error: "No se pudo registrar el análisis." };
  }
  const scanId = scan.id as string;

  try {
    const { analyzePhoto } = await import("@/lib/gemini");
    const { prepareForAi, cropProduct } = await import("@/lib/image");

    // Original completa: se conserva siempre en su carpeta del análisis.
    const fileName = path.split("/").pop() ?? "foto.jpg";
    const originalPath = `${user.id}/originals/${scanId}/${fileName}`;
    const { error: cpErr } = await sb.storage.from("nevera").copy(path, originalPath);
    if (cpErr) throw new Error("No se pudo guardar la foto original: " + cpErr.message);
    await sb.storage.from("nevera").remove([path]);
    const meta = await (await import("sharp")).default(buf).metadata();
    await sb.from("pantry_photos").insert({ user_id: user.id, scan_id: scanId, kind: "original", storage_path: originalPath, width: meta.width ?? null, height: meta.height ?? null });

    // Copia reducida solo para la IA.
    const ai = await prepareForAi(buf);
    const items = await analyzePhoto(ai.data.toString("base64"), "image/jpeg");

    // Un recorte por producto. Si el recorte no es fiable, se marca para revisión manual.
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const crop = await cropProduct(buf, it.box_2d);
      let cropPath: string | null = null;
      if (crop) {
        cropPath = `${user.id}/products/${scanId}/${i}.webp`;
        const { error: upErr } = await sb.storage.from("nevera").upload(cropPath, crop.data, { contentType: "image/webp", upsert: false });
        if (upErr) cropPath = null;
      }
      out.push({ ...it, crop_path: cropPath, width: crop?.width ?? null, height: crop?.height ?? null, needs_confirmation: it.needs_confirmation || !cropPath });
    }

    await sb.from("scan_history").update({ scan_status: "done", model_used: process.env.GEMINI_MODEL || "gemini-2.5-flash", detected_count: out.length }).eq("id", scanId);
    return { scanId, originalPath, items: out };
  } catch (e) {
    await sb.from("scan_history").update({ scan_status: "error", error: (e as Error).message.slice(0, 300) }).eq("id", scanId);
    await sb.rpc("refund_ai_quota");
    return { error: (e as Error).message };
  } finally {
    await sb.rpc("release_ai_slot");
  }
}

const savedItem = z.object({
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().max(80).nullable().optional(),
  category: z.string().max(40),
  quantity: z.number().min(0).max(9999),
  unit: z.string().max(20),
  estimated_content: z.string().max(80).nullable().optional(),
  expires_on: z.string().nullable().optional(),
  date_type: z.enum(["caducidad", "consumo_preferente"]).nullable().optional(),
  date_confidence: z.number().min(0).max(1).default(0),
  identification_confidence: z.number().min(0).max(1).default(0),
  needs_confirmation: z.boolean(),
  storage_location: z.enum(["nevera", "congelador", "despensa"]).default("nevera"),
  storage_info: z.string().max(160).nullable().optional(),
  crop_path: z.string().max(400).nullable().optional(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
});

/** Guarda los productos ya revisados por ti. Solo entra en el inventario lo confirmado. */
export async function savePantryItems(input: { scanId: string | null; originalPath: string | null; items: unknown[]; isFixed: boolean }) {
  try {
    const { sb, user } = await owner();
    const items = z.array(savedItem).max(50).parse(input.items);
    if (!items.length) return { error: "No hay productos que guardar." };
    for (const it of items) {
      if (it.crop_path && !it.crop_path.startsWith(`${user.id}/`)) return { error: "Ruta de foto no válida" };
    }
    const scanId = input.scanId && /^[0-9a-f-]{36}$/.test(input.scanId) ? input.scanId : null;
    const rows = items.map((i) => ({
      user_id: user.id,
      name: i.name,
      brand: i.brand || null,
      category: i.category,
      quantity: i.quantity,
      unit: i.unit || "ud",
      estimated_content: i.estimated_content || null,
      expires_on: i.expires_on || null,
      date_type: i.expires_on ? i.date_type ?? "caducidad" : null,
      date_confidence: i.date_confidence,
      identification_confidence: i.identification_confidence,
      needs_confirmation: i.needs_confirmation,
      storage_location: i.storage_location,
      storage_info: i.storage_info || null,
      is_fixed: input.isFixed,
      min_qty: 1,
      photo_path: i.crop_path ?? input.originalPath ?? null,
      scan_id: scanId,
    }));
    const { data: inserted, error } = await sb.from("pantry_items").insert(rows).select("id, name");
    if (error || !inserted) return { error: error?.message ?? "No se pudo guardar" };

    const photos = inserted.flatMap((row, idx) => {
      const it = items[idx];
      return it.crop_path ? [{ user_id: user.id, item_id: row.id, scan_id: scanId, kind: "recorte", storage_path: it.crop_path, width: it.width ?? null, height: it.height ?? null }] : [];
    });
    if (photos.length) await sb.from("pantry_photos").insert(photos);
    await sb.from("pantry_history").insert(inserted.map((row, idx) => ({ user_id: user.id, item_id: row.id, action: "creado", new: { name: items[idx].name, quantity: items[idx].quantity } })));

    revalidatePath("/nevera");
    return { ok: `Guardados ${inserted.length} productos.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Registra una foto subida a mano y crea el producto sin análisis. */
export async function attachPhoto(path: string, name: string) {
  const { sb, user } = await owner();
  if (!path.startsWith(`${user.id}/`)) throw new Error("Ruta no válida");
  const { error } = await sb.from("pantry_items").insert({ user_id: user.id, name: z.string().trim().min(1).max(120).parse(name), quantity: 1, unit: "ud", min_qty: 1, photo_path: path });
  if (error) throw new Error(error.message);
  revalidatePath("/nevera");
}
