import type { Cell, Columns } from "../table";
import { cellText } from "../table";
import type { BankParser } from "./base";

/**
 * Adaptador de imagin (CaixaBank). Extractos en CSV o Excel con cabeceras tipo:
 * Fecha | Fecha valor | Concepto | Importe | Saldo  (las variantes de nombre se aceptan por alias).
 * Si el banco cambia el formato, el usuario puede corregir el mapeo de columnas en el importador.
 */
export const ImaginParser: BankParser = {
  id: "imagin",
  label: "imagin (CaixaBank)",
  aliases: {
    date: [/^fecha( de)?( operacion| oper\.?| movimiento)?$/, /^f\.? ?operacion$/],
    valueDate: [/^fecha valor$/, /^f\.? ?valor$/],
    description: [/^concepto( del movimiento)?$/, /^descripcion$/, /^detalle$/, /^movimiento$/],
    amount: [/^importe( \(eur\)| eur)?$/, /^cantidad$/, /^monto$/],
    balance: [/^saldo( contable| disponible)?( \(eur\)| eur)?$/],
    currency: [/^moneda$/, /^divisa$/],
    reference: [/^referencia$/, /^num(ero)?\.? ?(de )?referencia$/],
  },
  required: ["date", "amount", "description"],
  signature: [/^fecha valor$/, /^saldo/, /^concepto/],
  describe(row: Cell[], columns: Columns): string {
    const idx = columns.description;
    return idx == null ? "" : cellText(row[idx]);
  },
};
