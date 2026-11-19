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

const schema = z.object({
  kind: z.enum(["analitica", "revision", "lesion", "imagen", "otro"]),
  title: z.string().trim().min(1).max(160),
  eventDate: z.string().optional(),
  path: z.string().max(400),
  fileName: z.string().min(1).max(200),
  mime: z.string().max(120).optional(),
  size: z.number().int().positive().max(20 * 1024 * 1024),
  notes: z.string().max(1000).optional(),
});

/** Registra un archivo ya subido al bucket privado de salud. */
export async function registerHealthFile(input: z.infer<typeof schema>) {
  const { sb, user } = await owner();
  const d = schema.parse(input);
  if (!d.path.startsWith(`${user.id}/`)) throw new Error("Ruta no válida");
  const folder = d.path.split("/").slice(0, -1).join("/");
  const { data: listed } = await sb.storage.from("salud").list(folder, { search: d.path.split("/").pop() });
  if (!listed?.length) throw new Error("El archivo no se ha subido correctamente.");
  const { error } = await sb.from("health_records").insert({
    user_id: user.id, kind: d.kind, title: d.title, event_date: d.eventDate || null, file_path: d.path,
    file_name: d.fileName, mime_type: d.mime || null, size_bytes: d.size, notes: d.notes || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/vida/salud");
}

export async function deleteHealthFile(id: string) {
  const { sb } = await owner();
  const uid = z.string().uuid().parse(id);
  const { data: rec } = await sb.from("health_records").select("file_path").eq("id", uid).maybeSingle();
  if (!rec) return;
  await sb.storage.from("salud").remove([rec.file_path]);
  await sb.from("health_records").delete().eq("id", uid);
  revalidatePath("/vida/salud");
}
