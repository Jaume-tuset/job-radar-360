import type { AccountId } from "../model";
import type { Rows, Columns } from "../table";
import { ImaginParser } from "./imagin";
import { N26Parser } from "./n26";
import { parseWithParser, scoreParser, type BankParser, type ParseReport } from "./base";

export const PARSERS: Record<AccountId, BankParser> = { imagin: ImaginParser, n26: N26Parser };
export { ImaginParser, N26Parser, parseWithParser };
export type { BankParser, ParseReport };

const DETECT_THRESHOLD = 0.7;

/** Detecta el banco y formato del archivo. Si el usuario ya eligió banco, se usa ese y se avisa si no encaja. */
export function analyzeRows(rows: Rows, chosen?: AccountId): {
  detected: AccountId | null;
  scores: Record<AccountId, number>;
  report: ParseReport;
  parserId: AccountId;
  mismatch: boolean;
} {
  const scores = {
    imagin: scoreParser(rows, ImaginParser),
    n26: scoreParser(rows, N26Parser),
  } as Record<AccountId, number>;
  const best = (Object.keys(scores) as AccountId[]).sort((a, b) => scores[b] - scores[a])[0];
  const detected = scores[best] >= DETECT_THRESHOLD ? best : null;
  const parserId = chosen ?? detected ?? best;
  const report = parseWithParser(rows, PARSERS[parserId]);
  return { detected, scores, report, parserId, mismatch: !!chosen && !!detected && detected !== chosen };
}

/** Vuelve a parsear con un mapeo de columnas corregido a mano por el usuario. */
export function reparseWithMapping(rows: Rows, parserId: AccountId, headerRow: number, columns: Columns): ParseReport {
  return parseWithParser(rows, PARSERS[parserId], { headerRow, columns });
}
