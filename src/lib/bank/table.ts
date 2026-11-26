import Papa from "papaparse";
import * as XLSX from "xlsx";
import { plain, type Field } from "./model";

export type Cell = string | number | boolean | Date | null | undefined;
export type Rows = Cell[][];
export type Columns = Partial<Record<Field, number>>;

/** Lee un CSV. Detecta el separador automáticamente (coma o punto y coma). */
export function readCsvText(text: string): Rows {
  const clean = text.replace(/^﻿/, "");
  const delimiter = pickDelimiter(clean);
  // Las líneas vacías se conservan para que el número de fila coincida con el del archivo.
  const res = Papa.parse<string[]>(clean, { skipEmptyLines: false, delimiter });
  return res.data.map((r) => r.map((c) => c.trim()));
}

/**
 * Elige el separador por la mediana de campos por línea. La autodetección de PapaParse se confunde con
 * importes como «1.850,00» (coma decimal) y elige la coma en vez del punto y coma.
 */
function pickDelimiter(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "").slice(0, 40);
  let best = ",";
  let bestScore = -1;
  for (const d of [";", ",", "\t", "|"]) {
    const counts = lines.map((l) => Papa.parse<string[]>(l, { delimiter: d }).data[0]?.length ?? 0).sort((a, b) => a - b);
    const median = counts.length ? counts[Math.floor(counts.length / 2)] : 0;
    if (median > bestScore) {
      bestScore = median;
      best = d;
    }
  }
  return best;
}

/** Lee la primera hoja de un Excel como matriz de celdas (sin formato, fechas como número de serie). */
export function readXlsxBuffer(buf: ArrayBuffer): Rows {
  const wb = XLSX.read(buf, { type: "array", cellDates: false });
  const first = wb.SheetNames[0];
  if (!first) return [];
  const ws = wb.Sheets[first];
  return XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: null, blankrows: false });
}

/** Lee un archivo del navegador. Los CSV en Windows-1252 (habitual en bancos españoles) se decodifican solos. */
export async function readBankFile(file: File): Promise<{ kind: "csv" | "xlsx"; rows: Rows }> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    return { kind: "xlsx", rows: readXlsxBuffer(await file.arrayBuffer()) };
  }
  if (!name.endsWith(".csv") && !name.endsWith(".txt")) throw new Error("Formato no admitido. Usa un CSV o un Excel (.xlsx).");
  const buf = await file.arrayBuffer();
  let text = new TextDecoder("utf-8").decode(buf);
  if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
  return { kind: "csv", rows: readCsvText(text) };
}

export function cellText(c: Cell): string {
  if (c == null) return "";
  if (c instanceof Date) return c.toISOString();
  return String(c).trim();
}

/** Encuentra qué columna corresponde a cada campo, según las cabeceras y los alias de cada banco. */
export function mapColumns(headers: string[], aliases: Partial<Record<Field, RegExp[]>>): Columns {
  const out: Columns = {};
  const norm = headers.map((h) => plain(h));
  for (const field of Object.keys(aliases) as Field[]) {
    const pats = aliases[field] ?? [];
    const idx = norm.findIndex((h) => h !== "" && pats.some((p) => p.test(h)));
    if (idx >= 0) out[field] = idx;
  }
  return out;
}

/** Busca la fila de cabecera entre las primeras 40: la que más campos obligatorios reconoce. */
export function findHeader(rows: Rows, aliases: Partial<Record<Field, RegExp[]>>, required: Field[]): { row: number; columns: Columns; score: number } | null {
  let best: { row: number; columns: Columns; score: number } | null = null;
  const limit = Math.min(rows.length, 40);
  for (let i = 0; i < limit; i++) {
    const headers = rows[i].map(cellText);
    if (headers.filter(Boolean).length < 2) continue;
    const columns = mapColumns(headers, aliases);
    const score = required.filter((f) => columns[f] != null).length;
    if (score > 0 && (!best || score > best.score)) best = { row: i, columns, score };
  }
  return best;
}
