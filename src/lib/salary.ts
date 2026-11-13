import type { RawOffer, Track } from "./types";

/** Conversión APROXIMADA solo para puntuar/comparar; en pantalla siempre se muestra la moneda original. */
const FX_TO_EUR: Record<string, number> = { EUR: 1, USD: 0.9, GBP: 1.15, CHF: 1.05 };
const FULL_TIME_HOURS_YEAR = 1760;

export function parseSalaryText(text: string | null): Pick<RawOffer, "salaryMin" | "salaryMax" | "salaryPeriod" | "salaryCurrency"> | null {
  if (!text) return null;
  const t = text.toLowerCase().replace(/\s/g, " ");
  const currency = /\$|usd/.test(t) ? "USD" : /£|gbp/.test(t) ? "GBP" : /chf/.test(t) ? "CHF" : /€|eur/.test(t) ? "EUR" : null;
  const nums = [...t.matchAll(/(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(k)?/g)]
    .map((m) => {
      let raw = m[1];
      if (/[.,]\d{3}($|[^\d])/.test(raw)) raw = raw.replace(/[.,]/g, "");
      else raw = raw.replace(",", ".");
      let n = parseFloat(raw);
      if (m[2]) n *= 1000;
      return n;
    })
    .filter((n) => n >= 5 && n < 1_000_000);
  if (!nums.length) return null;
  const period = /hora|hour|\/h\b|per h|\bh\b/.test(t) ? "hora" : /mes|month|mensual/.test(t) ? "mensual" : "anual";
  return {
    salaryMin: Math.min(...nums.slice(0, 2)),
    salaryMax: Math.max(...nums.slice(0, 2)),
    salaryPeriod: period,
    salaryCurrency: currency ?? "EUR",
  };
}

export function toAnnualEur(value: number | null, period: RawOffer["salaryPeriod"], currency: string | null): number | null {
  if (value == null || !period) return null;
  const fx = FX_TO_EUR[(currency ?? "EUR").toUpperCase()];
  if (!fx) return null;
  const v = value * fx;
  if (period === "anual") return Math.round(v);
  if (period === "mensual") return Math.round(v * 12);
  return Math.round(v * FULL_TIME_HOURS_YEAR);
}

export function toHourlyEur(value: number | null, period: RawOffer["salaryPeriod"], currency: string | null): number | null {
  if (value == null || !period) return null;
  const fx = FX_TO_EUR[(currency ?? "EUR").toUpperCase()];
  if (!fx) return null;
  if (period === "hora") return value * fx;
  if (period === "mensual") return (value * fx * 12) / FULL_TIME_HOURS_YEAR;
  return (value * fx) / FULL_TIME_HOURS_YEAR;
}

/**
 * Neto mensual ESTIMADO (12 pagas) para asalariado en España: soltero, sin hijos, contrato indefinido,
 * escala IRPF general estatal+autonómica aproximada. Es orientativo y así se etiqueta en la interfaz.
 * No se calcula para autónomos/freelance ni para salarios fuera de España.
 */
export function estimateNetMonthly(grossAnnual: number | null, track: Track, country: string | null): number | null {
  if (!grossAnnual || track === "complementario") return null;
  if (country && !/espa|spain|^es$/i.test(country)) return null;
  const ss = Math.min(grossAnnual, 61214) * 0.065; // cotización trabajador aprox. (incluye MEI)
  let reduction = 0;
  const net = grossAnnual - ss;
  if (net <= 14852) reduction = 7302;
  else if (net <= 19747.5) reduction = 7302 - 1.75 * (net - 14852);
  const base = Math.max(0, net - 2000 - reduction);
  const brackets: [number, number][] = [
    [12450, 0.19],
    [20200, 0.24],
    [35200, 0.3],
    [60000, 0.37],
    [300000, 0.45],
    [Infinity, 0.47],
  ];
  const tax = (b: number) => {
    let prev = 0;
    let acc = 0;
    for (const [lim, rate] of brackets) {
      if (b <= prev) break;
      acc += (Math.min(b, lim) - prev) * rate;
      prev = lim;
    }
    return acc;
  };
  const irpf = Math.max(0, tax(base) - tax(5550)); // mínimo personal
  return Math.round((grossAnnual - ss - irpf) / 12);
}
