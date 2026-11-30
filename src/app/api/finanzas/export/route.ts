import * as XLSX from "xlsx";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";

/** Descarga los movimientos en Excel o CSV: ?account=1|2 (o sin parámetro para ambas) y ?format=csv (por defecto xlsx). */
export async function GET(req: Request) {
  const ctx = await requireUser().catch(() => null);
  if (!ctx || ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return new Response("No autorizado", { status: 401 });
  const params = new URL(req.url).searchParams;
  const acc = params.get("account");
  const csv = params.get("format") === "csv";
  let q = ctx.sb.from("bank_transactions").select("account, occurred_on, description, amount, balance, category").order("occurred_on", { ascending: false }).limit(50000);
  if (acc === "1" || acc === "2") q = q.eq("account", Number(acc));
  const { data, error } = await q;
  if (error) return new Response(error.message, { status: 500 });
  const rows = (data ?? []).map((r) => ({ Cuenta: r.account, Fecha: r.occurred_on, Concepto: r.description, Importe: Number(r.amount), Saldo: r.balance == null ? "" : Number(r.balance), Categoría: r.category }));
  const base = `movimientos${acc === "1" || acc === "2" ? `-cuenta-${acc}` : ""}`;
  if (csv) {
    // Punto y coma y decimal con coma: así lo abre bien Excel en español. BOM para que respete las tildes.
    const sheet = XLSX.utils.json_to_sheet(rows.map((r) => ({ ...r, Importe: String(r.Importe).replace(".", ","), Saldo: r.Saldo === "" ? "" : String(r.Saldo).replace(".", ",") })));
    const text = "﻿" + XLSX.utils.sheet_to_csv(sheet, { FS: ";" });
    return new Response(text, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${base}.csv"` } });
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Movimientos");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${base}.xlsx"` } });
}
