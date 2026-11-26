import { categorize } from "../finance";
import { plain, type AccountId, type ParsedTransaction } from "./model";

/** Movimiento listo para guardar (sin id de base de datos). */
export interface NewTransaction {
  accountId: AccountId;
  date: string;
  valueDate: string | null;
  description: string;
  amountCents: number;
  currency: string;
  balanceCents: number | null;
  reference: string | null;
  category: string;
  fingerprint: string;
  refKey: string | null;
  sourceRow: number;
}

export interface ExistingKey {
  id: string;
  accountId: AccountId;
  date: string;
  amountCents: number;
  description: string;
  fingerprint: string;
  refKey: string | null;
}

/**
 * Calcula las claves de cada movimiento.
 * - Huella: cuenta + fecha + importe + descripción normalizada + moneda. Si dos movimientos son idénticos dentro del mismo
 *   archivo se numeran (#1, #2…) para no confundir un café repetido con un duplicado.
 * - Referencia única (refKey): solo si el extracto trae referencia; se combina con fecha e importe porque las referencias
 *   de algunos bancos se repiten (p. ej., el mismo comercio en cada recibo mensual).
 */
export function buildKeys(parsed: ParsedTransaction[]): NewTransaction[] {
  const baseCount = new Map<string, number>();
  const refCount = new Map<string, number>();
  return parsed.map((p) => {
    const base = [p.accountId, p.date, p.amountCents, plain(p.description), p.currency].join("|");
    const n = (baseCount.get(base) ?? 0) + 1;
    baseCount.set(base, n);

    let refKey: string | null = null;
    if (p.reference) {
      const refBase = [p.accountId, "ref", plain(p.reference), p.date, p.amountCents].join("|");
      const m = (refCount.get(refBase) ?? 0) + 1;
      refCount.set(refBase, m);
      refKey = `${refBase}#${m}`;
    }
    return {
      accountId: p.accountId,
      date: p.date,
      valueDate: p.valueDate,
      description: p.description,
      amountCents: p.amountCents,
      currency: p.currency,
      balanceCents: p.balanceCents,
      reference: p.reference,
      category: categorize(p.description, p.amountCents / 100),
      fingerprint: `${base}#${n}`,
      refKey,
      sourceRow: p.sourceRow,
    };
  });
}

export interface ImportPlan {
  insert: NewTransaction[];
  duplicates: { incoming: NewTransaction; match: ExistingKey }[];
  possible: { incoming: NewTransaction; match: ExistingKey }[];
}

/**
 * Decide qué hacer con cada movimiento del archivo frente a lo ya guardado.
 * - duplicado exacto (misma huella o misma referencia única): se descarta automáticamente y se cuenta.
 * - posible duplicado (misma cuenta, fecha e importe pero con otra descripción u otra ocurrencia): se importa por defecto,
 *   pero se muestra para que el usuario lo revise y lo descarte si hace falta.
 */
export function planImport(incoming: NewTransaction[], existing: ExistingKey[]): ImportPlan {
  const fingerprints = new Map<string, ExistingKey>();
  const refs = new Map<string, ExistingKey>();
  const byDay = new Map<string, ExistingKey>();
  for (const e of existing) {
    fingerprints.set(e.fingerprint, e);
    if (e.refKey) refs.set(e.refKey, e);
    const dayKey = `${e.accountId}|${e.date}|${e.amountCents}`;
    if (!byDay.has(dayKey)) byDay.set(dayKey, e);
  }
  const plan: ImportPlan = { insert: [], duplicates: [], possible: [] };
  const seenInFile = new Set<string>();
  for (const item of incoming) {
    const exact = fingerprints.get(item.fingerprint) ?? (item.refKey ? refs.get(item.refKey) : undefined);
    if (exact) {
      plan.duplicates.push({ incoming: item, match: exact });
      continue;
    }
    if (seenInFile.has(item.fingerprint)) continue; // defensivo: no debería ocurrir tras buildKeys
    seenInFile.add(item.fingerprint);
    const near = byDay.get(`${item.accountId}|${item.date}|${item.amountCents}`);
    if (near) plan.possible.push({ incoming: item, match: near });
    plan.insert.push(item);
  }
  return plan;
}
