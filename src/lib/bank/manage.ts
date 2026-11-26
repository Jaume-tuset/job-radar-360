import { bankDb, buildBackup, wipeAll, type BudgetRow, type SavingsGoalRow, type TransactionRow } from "./db";

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function loadTransactions(): Promise<TransactionRow[]> {
  return bankDb().transactions.toArray();
}

export async function loadBudgets(): Promise<BudgetRow[]> {
  return bankDb().budgets.toArray();
}

export async function loadGoals(): Promise<SavingsGoalRow[]> {
  return bankDb().savingsGoals.toArray();
}

/** Presupuesto mensual por categoría. Una categoría solo puede tener un presupuesto. */
export async function saveBudget(category: string, limitEuros: number): Promise<void> {
  if (!Number.isFinite(limitEuros) || limitEuros <= 0) throw new Error("El límite debe ser mayor que 0.");
  const db = bankDb();
  const existing = await db.budgets.where("category").equals(category).first();
  await db.budgets.put({ id: existing?.id ?? newId(), category, monthlyLimitCents: Math.round(limitEuros * 100) });
}

export async function deleteBudget(id: string): Promise<void> {
  await bankDb().budgets.delete(id);
}

export async function saveGoal(input: { id?: string; name: string; targetEuros: number; savedEuros: number }): Promise<void> {
  const name = input.name.trim().slice(0, 80);
  if (!name) throw new Error("Ponle un nombre al objetivo.");
  if (!(input.targetEuros > 0)) throw new Error("La cantidad objetivo debe ser mayor que 0.");
  if (!(input.savedEuros >= 0)) throw new Error("La cantidad ahorrada no puede ser negativa.");
  await bankDb().savingsGoals.put({
    id: input.id ?? newId(),
    name,
    targetCents: Math.round(input.targetEuros * 100),
    savedCents: Math.round(input.savedEuros * 100),
  });
}

export async function deleteGoal(id: string): Promise<void> {
  await bankDb().savingsGoals.delete(id);
}

/** Marca o desmarca un movimiento como transferencia propia (decisión manual). */
export async function setOwnTransfer(id: string, own: boolean | null): Promise<void> {
  await bankDb().transactions.update(id, { transferOverride: own });
}

/** Descarga una copia completa de los datos financieros locales como JSON. */
export async function downloadBackup(): Promise<void> {
  const backup = await buildBackup(bankDb());
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `finanzas-copia-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function deleteAllLocal(): Promise<void> {
  await wipeAll(bankDb());
}
