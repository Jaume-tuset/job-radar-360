import { cleanDescription, normalizeCurrency, parseAmountCents, parseDateIso, plain, type AccountId, type Field, type ParsedTransaction } from "../model";
import { cellText, findHeader, type Cell, type Columns, type Rows } from "../table";

/** Lo que cada banco define: cómo reconocer sus cabeceras y cómo construir el concepto. */
export interface BankParser {
  id: AccountId;
  label: string;
  /** Alias de cabecera por campo. Se comparan sobre texto normalizado (sin tildes, en minúsculas). */
  aliases: Partial<Record<Field, RegExp[]>>;
  /** Campos sin los que el extracto no se puede importar. */
  required: Field[];
  /** Cabeceras que identifican el banco. Cada acierto suma a la detección. */
  signature: RegExp[];
  /** Construye el concepto del movimiento a partir de la fila. */
  describe(row: Cell[], columns: Columns): string;
}

export interface ParseReport {
  headerRow: number | null;
  columns: Columns;
  headers: string[];
  transactions: ParsedTransaction[];
  invalid: { row: number; reason: string }[];
  emptyRows: number;
  period: { from: string; to: string } | null;
  missing: Field[];
}

const cellAt = (row: Cell[], idx: number | undefined): Cell => (idx == null ? null : row[idx] ?? null);

/** Aplica un parser (y opcionalmente un mapeo manual) a una matriz de filas. No inventa datos: lo que no se entiende va a `invalid`. */
export function parseWithParser(rows: Rows, parser: BankParser, override?: { headerRow: number; columns: Columns }): ParseReport {
  const found = override ? { row: override.headerRow, columns: override.columns } : findHeader(rows, parser.aliases, parser.required);
  const headerRow = found?.row ?? null;
  const headers = headerRow == null ? [] : rows[headerRow].map(cellText);
  const columns = found?.columns ?? {};
  const missing = parser.required.filter((f) => columns[f] == null);
  const report: ParseReport = { headerRow, columns, headers, transactions: [], invalid: [], emptyRows: 0, period: null, missing };
  if (headerRow == null || missing.length) return report;

  let from: string | null = null;
  let to: string | null = null;
  for (let i = headerRow + 1; i < rows.length; i++) {
    const row = rows[i];
    const sourceRow = i + 1;
    if (!row || row.every((c) => cellText(c) === "")) {
      report.emptyRows++;
      continue;
    }
    const date = parseDateIso(cellAt(row, columns.date));
    if (!date) {
      report.invalid.push({ row: sourceRow, reason: `Fecha no válida: «${cellText(cellAt(row, columns.date))}»` });
      continue;
    }
    const amountCents = parseAmountCents(cellAt(row, columns.amount));
    if (amountCents == null) {
      report.invalid.push({ row: sourceRow, reason: `Importe no válido: «${cellText(cellAt(row, columns.amount))}»` });
      continue;
    }
    const valueDateRaw = cellAt(row, columns.valueDate);
    const valueDate = valueDateRaw == null || cellText(valueDateRaw) === "" ? null : parseDateIso(valueDateRaw);
    const balanceRaw = cellAt(row, columns.balance);
    const balanceCents = balanceRaw == null || cellText(balanceRaw) === "" ? null : parseAmountCents(balanceRaw);
    const refRaw = cellText(cellAt(row, columns.reference));
    report.transactions.push({
      accountId: parser.id,
      date,
      valueDate,
      description: cleanDescription(parser.describe(row, columns)) || "Sin concepto",
      amountCents,
      currency: normalizeCurrency(cellAt(row, columns.currency)),
      balanceCents,
      reference: refRaw || null,
      sourceRow,
    });
    if (!from || date < from) from = date;
    if (!to || date > to) to = date;
  }
  if (from && to) report.period = { from, to };
  return report;
}

/** Puntúa un parser contra las cabeceras: firma del banco (60 %) más campos obligatorios encontrados (40 %). */
export function scoreParser(rows: Rows, parser: BankParser): number {
  const found = findHeader(rows, parser.aliases, parser.required);
  const requiredRatio = found ? found.score / parser.required.length : 0;
  const headers = found ? rows[found.row].map(cellText) : rows.slice(0, 40).flat().map(cellText);
  const norm = headers.map((h) => plain(h));
  const sig = parser.signature.length ? parser.signature.filter((re) => norm.some((h) => re.test(h))).length / parser.signature.length : 0;
  return sig * 0.6 + requiredRatio * 0.4;
}
