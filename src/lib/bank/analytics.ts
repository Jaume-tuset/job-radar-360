import { plain, type AccountId } from "./model";

/** Lo mínimo que necesitan los cálculos de una transacción guardada. */
export interface Row {
  id: string;
  accountId: AccountId;
  date: string;
  description: string;
  amountCents: number;
  category: string;
  balanceCents: number | null;
  transferOverride: boolean | null;
}

const TRANSFER_HINT = /transfer|traspaso|transf\.|mi cuenta|cuenta propia|entre cuentas|own account|between accounts|imagin|caixabank|caixa|n26/;
const MAX_DAYS_APART = 3;

function dayDiff(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
}

/**
 * Detecta transferencias entre tus dos cuentas: un cargo en una y un abono de igual importe en la otra, con hasta 3 días
 * de diferencia, y una pista en el concepto (o el mismo día). Cada movimiento se empareja una sola vez.
 * Devuelve los ids de ambas patas.
 */
export function detectInternalTransfers(rows: Row[]): Set<string> {
  const out = new Set<string>();
  const used = new Set<string>();
  const outgoing = rows.filter((r) => r.amountCents < 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const incoming = rows.filter((r) => r.amountCents > 0);
  for (const a of outgoing) {
    if (used.has(a.id)) continue;
    const candidates = incoming.filter(
      (b) =>
        !used.has(b.id) &&
        b.accountId !== a.accountId &&
        b.amountCents === -a.amountCents &&
        dayDiff(a.date, b.date) <= MAX_DAYS_APART,
    );
    const hinted = candidates.find((b) => TRANSFER_HINT.test(plain(a.description)) || TRANSFER_HINT.test(plain(b.description)));
    const sameDay = candidates.find((b) => b.date === a.date);
    const match = hinted ?? sameDay;
    if (!match) continue;
    used.add(a.id);
    used.add(match.id);
    out.add(a.id);
    out.add(match.id);
  }
  return out;
}

/** Marca final de transferencia propia: la decisión manual manda sobre la detección automática. */
export function isOwnTransfer(row: Row, autoSet: Set<string>): boolean {
  if (row.transferOverride != null) return row.transferOverride;
  return autoSet.has(row.id);
}

export interface MonthSummary {
  month: string; // YYYY-MM
  income: number; // euros
  expenses: number; // euros (positivo)
  saved: number;
}

export interface Dashboard {
  totalBalance: number | null; // euros; null si no hay saldos conocidos
  balances: Record<AccountId, { cents: number; asOf: string } | null>;
  months: MonthSummary[]; // cronológico, últimos 12 meses con datos
  currentMonth: MonthSummary;
  categoriesThisMonth: { category: string; spent: number }[]; // euros, sin transferencias propias
  categoriesByMonth: Record<string, { category: string; spent: number }[]>; // gastos por categoría de cada mes
  transfersExcluded: number; // número de patas excluidas
  averageSavingsRate: number | null;
}

const monthOf = (d: string) => d.slice(0, 7);

/** Cálculos del dashboard. Las transferencias propias no cuentan como ingreso ni gasto. */
export function buildDashboard(rows: Row[], now = new Date()): Dashboard {
  const autoSet = detectInternalTransfers(rows);
  const own = new Set(rows.filter((r) => isOwnTransfer(r, autoSet)).map((r) => r.id));
  const byMonth = new Map<string, { income: number; expenses: number }>();
  const cats = new Map<string, number>();
  const catsByMonth = new Map<string, Map<string, number>>();
  const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  for (const r of rows) {
    if (own.has(r.id)) continue;
    const m = monthOf(r.date);
    const acc = byMonth.get(m) ?? { income: 0, expenses: 0 };
    if (r.amountCents > 0) acc.income += r.amountCents;
    else acc.expenses += -r.amountCents;
    byMonth.set(m, acc);
    if (r.amountCents < 0) {
      const mc = catsByMonth.get(m) ?? new Map<string, number>();
      mc.set(r.category, (mc.get(r.category) ?? 0) + -r.amountCents);
      catsByMonth.set(m, mc);
    }
  }

  const toSummary = (month: string, v: { income: number; expenses: number }): MonthSummary => ({
    month,
    income: v.income / 100,
    expenses: v.expenses / 100,
    saved: (v.income - v.expenses) / 100,
  });
  const months = [...byMonth.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([m, v]) => toSummary(m, v)).slice(-12);
  const currentMonth = toSummary(curMonth, byMonth.get(curMonth) ?? { income: 0, expenses: 0 });

  const balances = {} as Dashboard["balances"];
  for (const acc of ["imagin", "n26"] as AccountId[]) {
    const last = rows
      .filter((r) => r.accountId === acc && r.balanceCents != null)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0];
    balances[acc] = last ? { cents: last.balanceCents as number, asOf: last.date } : null;
  }
  const known = Object.values(balances).filter((b): b is { cents: number; asOf: string } => b != null);
  const totalBalance = known.length ? known.reduce((s, b) => s + b.cents, 0) / 100 : null;

  const completed = months.filter((m) => m.month !== curMonth && m.income > 0);
  const averageSavingsRate = completed.length
    ? completed.reduce((s, m) => s + m.saved / m.income, 0) / completed.length
    : null;

  return {
    totalBalance,
    balances,
    months,
    currentMonth,
    categoriesThisMonth: [...(catsByMonth.get(curMonth) ?? cats).entries()].map(([category, c]) => ({ category, spent: c / 100 })).sort((a, b) => b.spent - a.spent),
    categoriesByMonth: Object.fromEntries([...catsByMonth.entries()].map(([m, mc]) => [m, [...mc.entries()].map(([category, c]) => ({ category, spent: c / 100 })).sort((a, b) => b.spent - a.spent)])),
    transfersExcluded: own.size,
    averageSavingsRate,
  };
}
