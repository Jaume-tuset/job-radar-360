import Dexie, { type Table } from "dexie";
import type { AccountId } from "./model";

/** Base de datos local (IndexedDB) del importador. Nada de esto sale del navegador. */

export interface AccountRow {
  id: AccountId;
  name: string;
  bank: string;
}

export interface TransactionRow {
  id: string;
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
  importId: string;
  transferOverride: boolean | null;
}

/** Archivo original (CSV/Excel) de cada importación, para poder volver a revisarlo. */
export interface ImportFileRow {
  importId: string;
  fileName: string;
  blob: Blob;
}

/** Registro de cada importación. El archivo original va aparte, en importFiles. */
export interface ImportRow {
  id: string;
  accountId: AccountId;
  fileName: string;
  format: "csv" | "xlsx";
  createdAt: string;
  periodFrom: string | null;
  periodTo: string | null;
  read: number;
  inserted: number;
  duplicates: number;
  possibleKept: number;
  possibleDiscarded: number;
  invalid: number;
}

export interface CategoryRow {
  id: string;
  name: string;
}

export interface BalanceSnapshotRow {
  id: string; // `${accountId}|${date}`
  accountId: AccountId;
  date: string;
  balanceCents: number;
}

export interface BudgetRow {
  id: string;
  category: string;
  monthlyLimitCents: number;
}

export interface SavingsGoalRow {
  id: string;
  name: string;
  targetCents: number;
  savedCents: number;
}

export class BankDb extends Dexie {
  accounts!: Table<AccountRow, string>;
  transactions!: Table<TransactionRow, string>;
  imports!: Table<ImportRow, string>;
  categories!: Table<CategoryRow, string>;
  balanceSnapshots!: Table<BalanceSnapshotRow, string>;
  budgets!: Table<BudgetRow, string>;
  savingsGoals!: Table<SavingsGoalRow, string>;
  importFiles!: Table<ImportFileRow, string>;

  constructor() {
    super("taskflow-finanzas-local");
    this.version(1).stores({
      accounts: "id",
      transactions: "id, accountId, date, fingerprint, refKey, importId, [accountId+date]",
      imports: "id, accountId, createdAt",
      categories: "id",
      balanceSnapshots: "id, accountId, date",
      budgets: "id, category",
      savingsGoals: "id",
    });
    this.version(2).stores({ importFiles: "importId" });
  }
}

let instance: BankDb | null = null;

/** Instancia perezosa: solo se abre IndexedDB en el navegador, nunca al renderizar en el servidor. */
export function bankDb(): BankDb {
  if (typeof window === "undefined") throw new Error("La base de datos local solo existe en el navegador.");
  if (!instance) instance = new BankDb();
  return instance;
}

export const DEFAULT_CATEGORIES = [
  "nomina", "vivienda", "suministros", "supermercado", "restaurantes", "transporte", "suscripciones", "seguros",
  "compras", "ocio", "salud", "comisiones", "transferencias", "ingresos_otros", "otros",
];

export const CATEGORY_LABEL: Record<string, string> = {
  nomina: "Nómina", vivienda: "Vivienda", suministros: "Suministros", supermercado: "Supermercado", restaurantes: "Restaurantes",
  transporte: "Transporte", suscripciones: "Suscripciones", seguros: "Seguros", compras: "Compras", ocio: "Ocio", salud: "Salud",
  comisiones: "Comisiones", transferencias: "Transferencias", ingresos_otros: "Otros ingresos", otros: "Otros",
};

/** Crea las cuentas y categorías base si no existen. */
export async function ensureSeeds(db: BankDb): Promise<void> {
  await db.transaction("rw", db.accounts, db.categories, async () => {
    if ((await db.accounts.count()) === 0) {
      await db.accounts.bulkAdd([
        { id: "imagin", name: "imagin", bank: "CaixaBank (imagin)" },
        { id: "n26", name: "N26", bank: "N26" },
      ]);
    }
    if ((await db.categories.count()) === 0) {
      await db.categories.bulkAdd(DEFAULT_CATEGORIES.map((c) => ({ id: c, name: CATEGORY_LABEL[c] ?? c })));
    }
  });
}

/** Borra todos los datos financieros locales. */
export async function wipeAll(db: BankDb): Promise<void> {
  await db.transaction("rw", [db.accounts, db.transactions, db.imports, db.importFiles, db.categories, db.balanceSnapshots, db.budgets, db.savingsGoals], async () => {
    await Promise.all([
      db.accounts.clear(),
      db.transactions.clear(),
      db.imports.clear(),
      db.importFiles.clear(),
      db.categories.clear(),
      db.balanceSnapshots.clear(),
      db.budgets.clear(),
      db.savingsGoals.clear(),
    ]);
  });
}

export interface BackupFile {
  app: "taskflow-finanzas-local";
  version: 1;
  exportedAt: string;
  data: {
    accounts: AccountRow[];
    transactions: TransactionRow[];
    imports: ImportRow[];
    categories: CategoryRow[];
    balanceSnapshots: BalanceSnapshotRow[];
    budgets: BudgetRow[];
    savingsGoals: SavingsGoalRow[];
  };
}

export async function buildBackup(db: BankDb): Promise<BackupFile> {
  const [accounts, transactions, imports, categories, balanceSnapshots, budgets, savingsGoals] = await Promise.all([
    db.accounts.toArray(),
    db.transactions.toArray(),
    db.imports.toArray(),
    db.categories.toArray(),
    db.balanceSnapshots.toArray(),
    db.budgets.toArray(),
    db.savingsGoals.toArray(),
  ]);
  return {
    app: "taskflow-finanzas-local",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: { accounts, transactions, imports, categories, balanceSnapshots, budgets, savingsGoals },
  };
}
