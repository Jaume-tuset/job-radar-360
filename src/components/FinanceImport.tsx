"use client";

import { useActionState } from "react";
import { importStatement } from "@/app/finance-actions";

/** Dos campos, uno por cuenta: sube el Excel del extracto de cada banco. */
export function FinanceImport() {
  const [state, action, pending] = useActionState(importStatement, null);
  return (
    <form action={action} className="card grid gap-3 p-5 md:grid-cols-[auto_1fr_auto] md:items-end">
      <div className="md:col-span-3">
        <h2 className="text-sm font-semibold">Importar extractos</h2>
        <p className="text-xs text-muted">Sube el Excel de cada cuenta. Necesita columnas de fecha, concepto, importe y, si lo tiene, saldo. Puedes volver a subir el mismo archivo sin duplicar nada.</p>
      </div>
      <select name="account" className="input w-auto" defaultValue="1" aria-label="Cuenta">
        <option value="1">Cuenta 1</option>
        <option value="2">Cuenta 2</option>
      </select>
      <input name="file" type="file" accept=".xlsx,.xls" required className="input file:mr-2 file:rounded file:border-0 file:bg-panel-2 file:px-2 file:py-1 file:text-fg" />
      <button className="btn-primary" disabled={pending}>{pending ? "Importando…" : "Importar Excel"}</button>
      {state?.error && <p className="text-sm text-bad md:col-span-3">{state.error}</p>}
      {state?.ok && <p className="text-sm text-good md:col-span-3">{state.ok}</p>}
    </form>
  );
}
