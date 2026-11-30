import { bankDb, ensureSeeds, type BankDb, type ImportFileRow, type ImportRow, type TransactionRow } from "./db";
import { buildKeys, planImport, type ExistingKey, type ImportPlan, type NewTransaction } from "./dedupe";
import type { Row } from "./analytics";
import type { AccountId, ParsedTransaction } from "./model";

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Calcula el plan de importación frente a lo que ya hay guardado para esa cuenta. */
export async function previewImport(accountId: AccountId, parsed: ParsedTransaction[]): Promise<{ rows: NewTransaction[]; plan: ImportPlan }> {
  const db = bankDb();
  await ensureSeeds(db);
  const rows = buildKeys(parsed);
  const existing = await db.transactions.where("accountId").equals(accountId).toArray();
  const keys: ExistingKey[] = existing.map((t) => ({
    id: t.id,
    accountId: t.accountId,
    date: t.date,
    amountCents: t.amountCents,
    description: t.description,
    fingerprint: t.fingerprint,
    refKey: t.refKey,
  }));
  return { rows, plan: planImport(rows, keys) };
}

export interface CommitInput {
  accountId: AccountId;
  fileName: string;
  /** Archivo original, que se guarda tal cual para poder revisarlo después. */
  file: File;
  format: "csv" | "xlsx";
  read: number;
  invalid: number;
  /** Movimientos nuevos que se guardan (ya sin los posibles duplicados que el usuario descartó). */
  toInsert: NewTransaction[];
  duplicates: number;
  possibleKept: number;
  possibleDiscarded: number;
  periodFrom: string | null;
  periodTo: string | null;
}

/** Guarda la importación (movimientos, registro y archivo original) en una sola transacción de IndexedDB. */
export async function commitImport(input: CommitInput): Promise<ImportRow> {
  const db: BankDb = bankDb();
  await ensureSeeds(db);
  const importId = newId();
  const record: ImportRow = {
    id: importId,
    accountId: input.accountId,
    fileName: input.fileName.slice(0, 200),
    format: input.format,
    createdAt: new Date().toISOString(),
    periodFrom: input.periodFrom,
    periodTo: input.periodTo,
    read: input.read,
    inserted: input.toInsert.length,
    duplicates: input.duplicates,
    possibleKept: input.possibleKept,
    possibleDiscarded: input.possibleDiscarded,
    invalid: input.invalid,
  };
  const txRows: TransactionRow[] = input.toInsert.map((t) => ({
    id: newId(),
    accountId: t.accountId,
    date: t.date,
    valueDate: t.valueDate,
    description: t.description,
    amountCents: t.amountCents,
    currency: t.currency,
    balanceCents: t.balanceCents,
    reference: t.reference,
    category: t.category,
    fingerprint: t.fingerprint,
    refKey: t.refKey,
    importId,
    transferOverride: null,
  }));

  // Saldo de cierre por día: el último movimiento con saldo de cada fecha.
  const lastBalanceByDay = new Map<string, number>();
  for (const t of [...input.toInsert].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.sourceRow - b.sourceRow))) {
    if (t.balanceCents != null) lastBalanceByDay.set(t.date, t.balanceCents);
  }
  const snapshots = [...lastBalanceByDay.entries()].map(([date, balanceCents]) => ({
    id: `${input.accountId}|${date}`,
    accountId: input.accountId,
    date,
    balanceCents,
  }));

  const fileRow: ImportFileRow = { importId, fileName: record.fileName, blob: input.file };

  await db.transaction("rw", [db.transactions, db.imports, db.importFiles, db.balanceSnapshots], async () => {
    for (let i = 0; i < txRows.length; i += 500) await db.transactions.bulkAdd(txRows.slice(i, i + 500));
    if (snapshots.length) await db.balanceSnapshots.bulkPut(snapshots);
    await db.imports.add(record);
    await db.importFiles.add(fileRow);
  });
  return record;
}

/** IDs de las importaciones que tienen su archivo original guardado. */
export async function loadImportFileIds(): Promise<string[]> {
  return (await bankDb().importFiles.toCollection().primaryKeys()) as string[];
}

/** Adjunta el archivo original a una importación anterior que no lo tiene guardado. */
export async function attachImportFile(importId: string, file: File): Promise<void> {
  const db = bankDb();
  const record = await db.imports.get(importId);
  if (!record) throw new Error("No existe esa importación.");
  await db.importFiles.put({ importId, fileName: file.name, blob: file });
}

/** Descarga el archivo original de una importación. Devuelve false si no se guardó (importaciones anteriores). */
export async function downloadImportFile(importId: string): Promise<boolean> {
  const row = await bankDb().importFiles.get(importId);
  if (!row) return false;
  const url = URL.createObjectURL(row.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = row.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** Carga todos los movimientos para los cálculos del dashboard. */
export async function loadRows(): Promise<Row[]> {
  const db = bankDb();
  const all = await db.transactions.toArray();
  return all.map((t) => ({
    id: t.id,
    accountId: t.accountId,
    date: t.date,
    description: t.description,
    amountCents: t.amountCents,
    category: t.category,
    balanceCents: t.balanceCents,
    transferOverride: t.transferOverride,
  }));
}

export async function setTransferOverride(id: string, value: boolean | null): Promise<void> {
  await bankDb().transactions.update(id, { transferOverride: value });
}

export async function loadImports(): Promise<ImportRow[]> {
  return bankDb().imports.orderBy("createdAt").reverse().toArray();
}
