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

const KINDS = ["cv", "carta", "certificado", "otro"] as const;

/** Registra en la tabla un archivo que el navegador ya ha subido al bucket privado. */
export async function registerDocument(input: { kind: string; title: string; path: string; fileName: string; mime: string; size: number; notes?: string }) {
  const { sb, user } = await owner();
  const d = z
    .object({
      kind: z.enum(KINDS),
      title: z.string().trim().min(1).max(120),
      path: z.string().startsWith(`${user.id}/`).max(400),
      fileName: z.string().min(1).max(200),
      mime: z.string().max(120),
      size: z.number().int().positive().max(10 * 1024 * 1024),
      notes: z.string().max(500).optional(),
    })
    .parse(input);
  // Comprueba que el archivo existe de verdad en el almacenamiento antes de registrarlo.
  const folder = d.path.split("/").slice(0, -1).join("/");
  const { data: listed } = await sb.storage.from("documentos").list(folder, { search: d.path.split("/").pop() });
  if (!listed?.length) throw new Error("El archivo no se ha subido correctamente.");
  const { error } = await sb.from("documents").insert({ user_id: user.id, kind: d.kind, title: d.title, file_path: d.path, file_name: d.fileName, mime_type: d.mime, size_bytes: d.size, notes: d.notes || null });
  if (error) throw new Error(error.message);
  revalidatePath("/perfil");
}

export async function deleteDocument(id: string) {
  const { sb } = await owner();
  const { data: doc } = await sb.from("documents").select("file_path").eq("id", z.string().uuid().parse(id)).maybeSingle();
  if (!doc) return;
  await sb.storage.from("documentos").remove([doc.file_path]);
  await sb.from("documents").delete().eq("id", id);
  revalidatePath("/perfil");
}

export async function setPrimaryDocument(id: string) {
  const { sb, user } = await owner();
  const { data: doc } = await sb.from("documents").select("kind").eq("id", z.string().uuid().parse(id)).maybeSingle();
  if (!doc) return;
  await sb.from("documents").update({ is_primary: false }).eq("user_id", user.id).eq("kind", doc.kind);
  await sb.from("documents").update({ is_primary: true }).eq("id", id);
  revalidatePath("/perfil");
}
