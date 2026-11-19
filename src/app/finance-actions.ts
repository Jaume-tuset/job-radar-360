"use server";

import { revalidatePath } from "next/cache";
import { env } from "@/lib/env";
import { dedupeKeys, parseStatement } from "@/lib/finance";
import { requireUser } from "@/lib/supabase/server";

async function owner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

/** Importa el Excel de una cuenta. Los movimientos ya existentes no se duplican. */
export async function importStatement(_: unknown, form: FormData) {
  try {
    const { sb, user } = await owner();
    const account = Number(form.get("account")) === 2 ? 2 : 1;
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return { error: "Elige un archivo Excel (.xlsx o .xls)." };
    if (file.size > 5 * 1024 * 1024) return { error: "El archivo pasa de 5 MB." };
    const txs = parseStatement(await file.arrayBuffer(), account);
    const keys = dedupeKeys(txs);
    const rows = txs.map((t, i) => ({
      user_id: user.id,
      account: t.account,
      occurred_on: t.occurredOn,
      description: t.description,
      amount: t.amount,
      balance: t.balance,
      category: t.category,
      dedupe_key: keys[i],
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from("bank_transactions").upsert(rows.slice(i, i + 500), { onConflict: "user_id,dedupe_key", ignoreDuplicates: true });
      if (error) return { error: error.message };
    }
    revalidatePath("/finanzas");
    return { ok: `Procesados ${txs.length} movimientos de la cuenta ${account}. Los que ya estaban no se han duplicado.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
