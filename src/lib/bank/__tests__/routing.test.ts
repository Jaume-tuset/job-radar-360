import { test } from "node:test";
import assert from "node:assert/strict";
import { readCsvText } from "../table";
import { analyzeRows } from "../parsers";

// Formato real de imagin: bloque de cabecera (IBAN/Periodo) y luego Concepto;Fecha;Importe;Saldo disponible.
const IMAGIN_CSV = [
  "IBAN;Saldo disponible;Periodo",
  "ES2021006361600100133397;1.013,62;01/01/2026 - 26/11/2026",
  "Concepto;Fecha;Importe;Saldo disponible",
  "MERCADONA POLIGON;25/11/2026;-18,30EUR;1.013,62EUR",
  "TRANSFER INMEDIATA;24/11/2026;320,86EUR;1.368,30EUR",
  "",
].join("\n");

test("un extracto de imagin se detecta y se lee completo", () => {
  const a = analyzeRows(readCsvText(IMAGIN_CSV), "imagin");
  assert.equal(a.detected, "imagin");
  assert.equal(a.mismatch, false);
  assert.equal(a.report.transactions.length, 2);
  assert.equal(a.report.invalid.length, 0);
  assert.equal(a.report.transactions[0].amountCents, -1830);
});
