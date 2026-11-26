import type { Cell, Columns } from "../table";
import { cellText } from "../table";
import type { BankParser } from "./base";

/**
 * Adaptador de N26. Exportación CSV de la app con cabeceras tipo:
 * Date | Payee | Account number | Transaction type | Payment reference | Amount (EUR) | ...
 * El concepto es el beneficiario; si no lo hay, la referencia de pago.
 */
export const N26Parser: BankParser = {
  id: "n26",
  label: "N26",
  aliases: {
    date: [/^date$/, /^fecha$/, /^booking date$/],
    description: [/^payee$/, /^beneficiario$/, /^nombre del beneficiario$/, /^description$/],
    amount: [/^amount \(eur\)$/, /^importe \(eur\)$/, /^amount$/, /^importe$/],
    reference: [/^payment reference$/, /^referencia de pago$/, /^referencia$/],
    currency: [/^currency$/, /^moneda$/],
  },
  required: ["date", "amount"],
  signature: [/^payee$|^beneficiario$/, /transaction type|tipo de transaccion/, /^amount \(eur\)$|^importe \(eur\)$/],
  describe(row: Cell[], columns: Columns): string {
    const payee = columns.description != null ? cellText(row[columns.description]) : "";
    if (payee) return payee;
    return columns.reference != null ? cellText(row[columns.reference]) : "";
  },
};
