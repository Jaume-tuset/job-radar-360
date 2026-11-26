/** Modelo común de movimientos bancarios. Todo el importe se guarda en céntimos (enteros) para evitar errores de coma flotante. */

export const ACCOUNTS = [
  { id: "imagin", label: "imagin", bank: "CaixaBank (imagin)" },
  { id: "n26", label: "N26", bank: "N26" },
] as const;

export type AccountId = (typeof ACCOUNTS)[number]["id"];

export interface Transaction {
  id: string;
  accountId: AccountId;
  date: string; // YYYY-MM-DD (fecha de operación)
  valueDate: string | null; // YYYY-MM-DD (fecha valor, si el banco la da)
  description: string;
  amountCents: number; // positivo = ingreso, negativo = gasto
  currency: string; // ISO 4217, p. ej. "EUR"
  balanceCents: number | null; // saldo tras el movimiento, si el extracto lo incluye
  reference: string | null; // referencia del banco, si existe
  category: string;
  fingerprint: string; // huella con cuenta, fecha, importe, descripción y moneda + nº de ocurrencia
  refKey: string | null; // clave de referencia única del banco, si existe
  importId: string;
  transferOverride: boolean | null; // null = detección automática; true/false = decisión manual del usuario
}

/** Movimiento ya normalizado por un parser, antes de calcular huellas y categoría. */
export interface ParsedTransaction {
  accountId: AccountId;
  date: string;
  valueDate: string | null;
  description: string;
  amountCents: number;
  currency: string;
  balanceCents: number | null;
  reference: string | null;
  sourceRow: number; // número de fila del archivo (1-based, contando la cabecera)
}

export const FIELDS = ["date", "valueDate", "description", "amount", "balance", "reference", "currency", "payee"] as const;
export type Field = (typeof FIELDS)[number];

export const FIELD_LABEL: Record<Field, string> = {
  date: "Fecha",
  valueDate: "Fecha valor",
  description: "Concepto / descripción",
  amount: "Importe",
  balance: "Saldo",
  reference: "Referencia",
  currency: "Moneda",
  payee: "Beneficiario",
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Quita tildes, pasa a minúsculas y colapsa espacios. Sirve para comparar cabeceras y conceptos. */
export function plain(s: unknown): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function centsToEuros(cents: number): number {
  return cents / 100;
}

/** Convierte un importe en texto (formato español o inglés) a céntimos. Devuelve null si no es un número válido. */
export function parseAmountCents(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.round(raw * 100) : null;
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s
    .replace(/−/g, "-") // signo menos Unicode
    .replace(/[ \s]/g, "")
    .replace(/€|EUR/gi, "");
  if (s.startsWith("+")) s = s.slice(1);
  if (s.startsWith("-")) {
    negative = true;
    s = s.slice(1);
  }
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    // El último separador es el decimal; el otro son miles.
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (hasComma) {
    s = s.replace(",", ".");
  } else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, ""); // 1.234 = mil doscientos treinta y cuatro
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const value = Number(s);
  if (!Number.isFinite(value)) return null;
  return Math.round((negative ? -value : value) * 100);
}

const MONTHS_OK = (y: number, m: number, d: number) => {
  if (m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

/** Fecha de Excel (número de serie) a YYYY-MM-DD. */
function excelSerialToIso(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 20000 || serial > 80000) return null;
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  return MONTHS_OK(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
}

/** Convierte fechas habituales de extractos (DD/MM/AAAA, DD.MM.AAAA, DD-MM-AAAA, AAAA-MM-DD, serial de Excel) a YYYY-MM-DD. */
export function parseDateIso(raw: unknown): string | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${pad(raw.getMonth() + 1)}-${pad(raw.getDate())}`;
  }
  if (typeof raw === "number") return excelSerialToIso(raw);
  const s = String(raw ?? "").trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return MONTHS_OK(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})(?!\d)/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return MONTHS_OK(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  return null;
}

/** Limpia el concepto: espacios repetidos fuera, máximo 300 caracteres. */
export function cleanDescription(raw: unknown): string {
  return String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
}

export function normalizeCurrency(raw: unknown): string {
  const s = String(raw ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(s) ? s : "EUR";
}

export function formatEur(cents: number): string {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(cents / 100);
}
