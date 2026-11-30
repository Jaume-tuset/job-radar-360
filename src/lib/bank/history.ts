import type { AccountId } from "./model";

/** Filtros del historial. Importes en céntimos; fechas en ISO (YYYY-MM-DD). */
export interface HistoryFilter {
  account: "all" | AccountId;
  text: string;
  type: "all" | "gasto" | "cobro";
  category: string | "all";
  from: string;
  to: string;
  minCents: number | null;
  maxCents: number | null;
}

export const EMPTY_FILTER: HistoryFilter = { account: "all", text: "", type: "all", category: "all", from: "", to: "", minCents: null, maxCents: null };

interface Movement {
  accountId: string;
  category?: string;
  date: string;
  description: string;
  amountCents: number;
}

/** Convierte "12,5" o "12.5" en céntimos. Vacío o no numérico → null (sin límite). */
export function eurosToCents(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function filterHistory<T extends Movement>(list: T[], f: HistoryFilter): T[] {
  const term = f.text.trim().toLowerCase();
  return list.filter((t) => {
    if (f.account !== "all" && t.accountId !== f.account) return false;
    if (term && !t.description.toLowerCase().includes(term)) return false;
    if (f.type === "gasto" && t.amountCents >= 0) return false;
    if (f.type === "cobro" && t.amountCents <= 0) return false;
    if (f.category !== "all" && t.category !== f.category) return false;
    if (f.from && t.date < f.from) return false;
    if (f.to && t.date > f.to) return false;
    // Los límites de importe se comparan con el valor absoluto: "más de 50 €" incluye gastos de -50 €.
    const abs = Math.abs(t.amountCents);
    if (f.minCents != null && abs < f.minCents) return false;
    if (f.maxCents != null && abs > f.maxCents) return false;
    return true;
  });
}

export type SortKey = "fecha" | "importe";

export function sortHistory<T extends Movement>(list: T[], key: SortKey, dir: "asc" | "desc"): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    const diff = key === "fecha" ? (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) : a.amountCents - b.amountCents;
    return diff * sign;
  });
}

/** Totales de un conjunto: gastos (negativos), cobros (positivos) y neto. */
export function totalsOf(list: Movement[]): { gastosCents: number; cobrosCents: number; netoCents: number; count: number } {
  let gastosCents = 0;
  let cobrosCents = 0;
  for (const t of list) {
    if (t.amountCents < 0) gastosCents += t.amountCents;
    else cobrosCents += t.amountCents;
  }
  return { gastosCents, cobrosCents, netoCents: gastosCents + cobrosCents, count: list.length };
}
