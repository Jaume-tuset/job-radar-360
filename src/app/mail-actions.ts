"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { sendMail, trashMail } from "@/lib/gmail";
import { requireUser } from "@/lib/supabase/server";

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

export async function sendMailAction(_: unknown, form: FormData) {
  try {
    await owner();
    const p = z
      .object({ to: z.string().email(), subject: z.string().trim().min(1).max(200), text: z.string().trim().min(1).max(10000), inReplyTo: z.string().max(300).optional() })
      .parse({ to: form.get("to"), subject: form.get("subject"), text: form.get("text"), inReplyTo: form.get("inReplyTo") || undefined });
    await sendMail(p);
    revalidatePath("/correo");
    return { ok: "Enviado." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function trashMailAction(uid: number) {
  await owner();
  await trashMail(uid);
  revalidatePath("/correo");
}
