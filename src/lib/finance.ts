import * as XLSX from "xlsx";

export interface Tx {
  account: 1 | 2;
  occurredOn: string; // YYYY-MM-DD
  description: string;
  amount: number;
  balance: number | null;
  category: string;
}

const pad = (n: number | string) => String(n).padStart(2, "0");
const plain = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Categorías por palabras clave del concepto del movimiento. El orden importa: la primera que encaja gana. */
const RULES: [string, RegExp][] = [
  ["nomina", /nomina|salario|sueldo|payroll/],
  ["vivienda", /alquiler|hipoteca|comunidad de propietarios|recibo casa|inmobiliaria/],
  ["suministros", /iberdrola|endesa|naturgy|gas natural|agua|aqualia|electric|luz\b|gas\b|telefon|movistar|orange|vodafone|masmovil|digi/],
  ["supermercado", /mercadona|carrefour|lidl|aldi|dia\b|eroski|consum|alcampo|supermerc|hiper/],
  ["restaurantes", /restaurant|bar\b|cafeteria|mcdonald|burger|kebab|pizza|glovo|uber ?eats|just eat|deliveroo/],
  ["transporte", /renfe|metro|bus\b|autobus|gasolin|repsol|cepsa|bp\b|shell|parking|peaje|taxi|uber\b|cabify|bolt/],
  ["suscripciones", /netflix|spotify|hbo|disney|prime|youtube|apple\.com|google \*|icloud|dropbox|chatgpt|openai|adobe|gym|basic-fit|vivagym|microsoft/],
  ["seguros", /seguro|mapfre|axa|allianz|mutua|sanitas|adeslas/],
  ["compras", /amazon|zara|primark|el corte|mediamarkt|ikea|leroy|decathlon|shein|aliexpress|temu/],
  ["ocio", /cine|teatro|concierto|steam|playstation|xbox|ticketmaster|entradas/],
  ["salud", /farmacia|clinica|hospital|dentist|optic/],
  ["comisiones", /comision|mantenimiento de cuenta|cuota tarjeta|intereses/],
  ["transferencias", /transfer|bizum|traspaso|envio dinero|recibo transferencia/],
];

export function categorize(description: string, amount: number): string {
  const d = plain(description);
  for (const [cat, re] of RULES) if (re.test(d)) return cat;
  return amount > 0 ? "ingresos_otros" : "otros";
}

function toDate(v: unknown): string | null {
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (d) return `${d.y}-${pad(d.m)}-${pad(d.d)}`;
  }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function toNum(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(/\s|€|EUR/gi, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Lee la primera hoja de un extracto: busca la fila de cabecera (fecha, concepto, importe, saldo) y devuelve los movimientos. */
export function parseStatement(buf: ArrayBuffer, account: 1 | 2): Tx[] {
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null });
  const headerIdx = rows.findIndex((r) => r.some((c) => /fecha/.test(plain(c))) && r.some((c) => /importe|cantidad|monto/.test(plain(c))));
  if (headerIdx < 0) throw new Error("No encuentro las columnas Fecha e Importe en el Excel. Exporta el extracto con cabeceras.");
  const head = rows[headerIdx].map((c) => plain(c));
  const col = (re: RegExp) => head.findIndex((h) => re.test(h));
  const dateCol = col(/fecha/);
  const descCol = col(/concepto|descripcion|detalle|movimiento|operacion/);
  const amountCol = col(/importe|cantidad|monto/);
  const balanceCol = col(/saldo/);
  const out: Tx[] = [];
  for (const r of rows.slice(headerIdx + 1)) {
    const date = toDate(r[dateCol]);
    const amount = toNum(r[amountCol]);
    if (!date || amount == null) continue;
    const description = String(r[descCol] ?? "").trim().slice(0, 300) || "Sin concepto";
    out.push({ account, occurredOn: date, description, amount, balance: balanceCol >= 0 ? toNum(r[balanceCol]) : null, category: categorize(description, amount) });
  }
  if (!out.length) throw new Error("El Excel no tiene movimientos reconocibles.");
  return out;
}

/** Clave estable para no duplicar un movimiento al volver a subir el mismo extracto. */
export function dedupeKeys(txs: Tx[]): string[] {
  const seen = new Map<string, number>();
  return txs.map((t) => {
    const base = `${t.account}|${t.occurredOn}|${t.amount.toFixed(2)}|${plain(t.description)}|${t.balance ?? ""}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return `${base}|${n}`;
  });
}

export interface Analysis {
  months: { month: string; income: number; expenses: number; saved: number }[];
  balances: Record<1 | 2, number | null>;
  lastFull: { month: string; income: number; expenses: number; rate: number | null } | null;
  bufferMonths: number | null;
  topCategories: { category: string; total: number; share: number }[];
  subscriptions: { name: string; monthly: number }[];
  recos: string[];
}

const CAT_NAME = (c: string) => c.replace(/_/g, " ");
const eur = (n: number) => `${Math.round(n).toLocaleString("es-ES")} €`;

/** Análisis general de los movimientos: meses, ahorro, colchón, categorías, suscripciones y recomendaciones generales. */
export function analyze(txs: Tx[], now = new Date()): Analysis {
  const byMonth = new Map<string, { income: number; expenses: number }>();
  for (const t of txs) {
    if (t.category === "transferencias") continue; // movimientos entre cuentas o Bizum: no son ni ingreso ni gasto
    const m = t.occurredOn.slice(0, 7);
    const acc = byMonth.get(m) ?? { income: 0, expenses: 0 };
    if (t.amount > 0) acc.income += t.amount;
    else acc.expenses += -t.amount;
    byMonth.set(m, acc);
  }
  const months = [...byMonth.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([month, v]) => ({ month, income: v.income, expenses: v.expenses, saved: v.income - v.expenses }));

  const latestBalance = (acc: 1 | 2) => {
    const last = txs.filter((t) => t.account === acc && t.balance != null).sort((a, b) => (a.occurredOn < b.occurredOn ? 1 : -1))[0];
    return last ? last.balance : null;
  };
  const balances = { 1: latestBalance(1), 2: latestBalance(2) } as Record<1 | 2, number | null>;
  const totalBalance = (balances[1] ?? 0) + (balances[2] ?? 0);

  const curMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`;
  const lastMonthRow = months.find((m) => m.month === prevMonth) ?? months.find((m) => m.month !== curMonth) ?? null;
  const lastFull = lastMonthRow
    ? { month: lastMonthRow.month, income: lastMonthRow.income, expenses: lastMonthRow.expenses, rate: lastMonthRow.income > 0 ? lastMonthRow.saved / lastMonthRow.income : null }
    : null;

  const recent = months.filter((m) => m.month !== curMonth).slice(0, 3);
  const avgExpenses = recent.length ? recent.reduce((s, m) => s + m.expenses, 0) / recent.length : null;
  const bufferMonths = avgExpenses && avgExpenses > 0 ? totalBalance / avgExpenses : null;

  const cats = new Map<string, number>();
  for (const t of txs) if (t.amount < 0 && t.category !== "transferencias" && recent.some((m) => m.month === t.occurredOn.slice(0, 7))) cats.set(t.category, (cats.get(t.category) ?? 0) + -t.amount);
  const catTotal = [...cats.values()].reduce((a, b) => a + b, 0);
  const topCategories = [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([category, total]) => ({ category, total, share: catTotal ? total / catTotal : 0 }));

  const subs = new Map<string, { months: Set<string>; total: number }>();
  for (const t of txs.filter((x) => x.category === "suscripciones" && x.amount < 0)) {
    const key = plain(t.description).slice(0, 30);
    const s = subs.get(key) ?? { months: new Set(), total: 0 };
    s.months.add(t.occurredOn.slice(0, 7));
    s.total += -t.amount;
    subs.set(key, s);
  }
  const subscriptions = [...subs.entries()]
    .map(([name, s]) => ({ name, monthly: s.total / s.months.size }))
    .sort((a, b) => b.monthly - a.monthly);
  const subsTotal = subscriptions.reduce((s, x) => s + x.monthly, 0);

  const recos: string[] = [];
  if (!txs.length) recos.push("Todavía no hay movimientos. Sube el Excel de cada cuenta para empezar el análisis.");
  if (lastFull) {
    if (lastFull.income === 0) recos.push("No veo ingresos en el último mes completo. Si tu nómina llega a otra cuenta, sube también ese extracto.");
    else if (lastFull.rate != null && lastFull.rate < 0) recos.push(`En ${lastFull.month} gastaste ${eur(-(lastFull.income - lastFull.expenses))} más de lo que ingresaste. Mira primero las categorías que más pesan.`);
    else if (lastFull.rate != null && lastFull.rate < 0.1) recos.push(`En ${lastFull.month} ahorraste el ${Math.round(lastFull.rate * 100)} % de tus ingresos. Un objetivo habitual es llegar al 10-20 %.`);
    else if (lastFull.rate != null) recos.push(`En ${lastFull.month} ahorraste el ${Math.round(lastFull.rate * 100)} % de tus ingresos. Buen ritmo: mantenlo.`);
  }
  // Los gastos fijos (vivienda, suministros, seguros) no se recortan a corto plazo: se mira la primera categoría variable.
  const FIXED = new Set(["vivienda", "suministros", "seguros", "comisiones"]);
  const variable = topCategories.find((c) => !FIXED.has(c.category));
  if (variable && variable.share > 0.25) recos.push(`«${CAT_NAME(variable.category)}» es el ${Math.round(variable.share * 100)} % de tus gastos variables recientes. Es donde más puedes ahorrar sin tocar lo fijo.`);
  if (subsTotal > 0) recos.push(`Suscripciones: unos ${eur(subsTotal)} al mes (${eur(subsTotal * 12)} al año). Revisa cuáles usas de verdad.`);
  if (bufferMonths != null) {
    if (bufferMonths < 3) recos.push(`Tu saldo cubre unos ${bufferMonths.toFixed(1)} meses de gasto. Antes de invertir conviene tener un colchón de 3 a 6 meses.`);
    else recos.push(`Tu saldo cubre unos ${bufferMonths.toFixed(1)} meses de gasto. Con un colchón de ese tamaño ya puedes plantearte qué hacer con el excedente. Para decidir en concreto, habla con un asesor; yo puedo explicarte criterios generales de fondos indexados, ETF y acciones.`);
  }
  return { months, balances, lastFull, bufferMonths, topCategories, subscriptions, recos };
}
