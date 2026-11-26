import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { parseAmountCents, parseDateIso } from "../model";
import { readCsvText, readXlsxBuffer } from "../table";
import { analyzeRows, reparseWithMapping } from "../parsers";
import { IMAGIN_CSV, IMAGIN_ROWS_XLSX, N26_CSV } from "./fixtures";

test("importes en formato español, inglés, negativos y entre paréntesis", () => {
  assert.equal(parseAmountCents("1.234,56"), 123456);
  assert.equal(parseAmountCents("1,234.56"), 123456);
  assert.equal(parseAmountCents("-12,50"), -1250);
  assert.equal(parseAmountCents("(12,50)"), -1250);
  assert.equal(parseAmountCents("−05"), -500);
  assert.equal(parseAmountCents("-10.99"), -1099);
  assert.equal(parseAmountCents("1.234"), 123400);
  assert.equal(parseAmountCents("25,00 €"), 2500);
  assert.equal(parseAmountCents("abc"), null);
  assert.equal(parseAmountCents(""), null);
  assert.equal(parseAmountCents(null), null);
});

test("fechas habituales y fechas de Excel; rechaza fechas imposibles", () => {
  assert.equal(parseDateIso("03/02/2026"), "2026-02-03");
  assert.equal(parseDateIso("03.02.26"), "2026-02-03");
  assert.equal(parseDateIso("2026-02-03"), "2026-02-03");
  assert.equal(parseDateIso(46023), "2026-01-01");
  assert.equal(parseDateIso("31/13/2026"), null);
  assert.equal(parseDateIso("30/02/2026"), null);
  assert.equal(parseDateIso("hoy"), null);
});

test("imagin CSV: salta líneas previas, separa filas válidas de inválidas y conserva la fila de origen", () => {
  const rows = readCsvText(IMAGIN_CSV);
  const { detected, report, parserId } = analyzeRows(rows);
  assert.equal(detected, "imagin");
  assert.equal(parserId, "imagin");
  assert.equal(report.headerRow, 3);
  assert.deepEqual(report.missing, []);
  assert.equal(report.transactions.length, 5);
  assert.equal(report.invalid.length, 2);
  assert.match(report.invalid[0].reason, /Fecha no válida/);
  assert.match(report.invalid[1].reason, /Importe no válido/);
  const nomina = report.transactions[0];
  assert.equal(nomina.accountId, "imagin");
  assert.equal(nomina.date, "2026-01-05");
  assert.equal(nomina.amountCents, 185000);
  assert.equal(nomina.balanceCents, 312040);
  assert.equal(nomina.sourceRow, 5);
  assert.deepEqual(report.period, { from: "2026-01-05", to: "2026-01-09" });
});

test("N26 CSV: detecta el banco, usa la referencia cuando no hay beneficiario y mantiene repetidos", () => {
  const rows = readCsvText(N26_CSV);
  const { detected, report, parserId } = analyzeRows(rows);
  assert.equal(detected, "n26");
  assert.equal(parserId, "n26");
  assert.equal(report.transactions.length, 4);
  assert.equal(report.invalid.length, 0);
  assert.equal(report.transactions[0].description, "Spotify AB");
  assert.equal(report.transactions[0].amountCents, -1099);
  assert.equal(report.transactions[0].reference, "SPOT-JAN");
  assert.equal(report.transactions[1].description, "Traspaso desde imagin");
  assert.equal(report.transactions[2].description, report.transactions[3].description);
});

test("si el usuario elige un banco que no encaja, se avisa (mismatch) pero se sigue leyendo con el elegido", () => {
  const res = analyzeRows(readCsvText(N26_CSV), "imagin");
  assert.equal(res.detected, "n26");
  assert.equal(res.mismatch, true);
  assert.equal(res.parserId, "imagin");
});

test("mapeo de columnas corregido a mano: reconoce cabeceras desconocidas tras reasignar campos", () => {
  const rows = readCsvText(
    ["Operacion;Dia;Texto;Cantidad", "1;2026-01-05;COMPRA DEMO;-9,99"].join("\n"),
  );
  const auto = analyzeRows(rows, "imagin").report;
  assert.ok(auto.missing.length > 0, "con alias de imagin faltan campos obligatorios");
  const fixed = reparseWithMapping(rows, "imagin", 0, { date: 1, description: 2, amount: 3 });
  assert.equal(fixed.missing.length, 0);
  assert.equal(fixed.transactions.length, 1);
  assert.equal(fixed.transactions[0].amountCents, -999);
  assert.equal(fixed.transactions[0].date, "2026-01-05");
});

test("Excel imagin: fechas como número de serie y saldo", () => {
  const ws = XLSX.utils.aoa_to_sheet(IMAGIN_ROWS_XLSX);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Movimientos");
  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const rows = readXlsxBuffer(buf);
  const { report, detected } = analyzeRows(rows);
  assert.equal(detected, "imagin");
  assert.equal(report.transactions.length, 2);
  assert.equal(report.transactions[0].date, "2026-01-05");
  assert.equal(report.transactions[1].amountCents, -6425);
  assert.equal(report.transactions[1].balanceCents, 305615);
});

test("archivo sin cabeceras reconocibles: no inventa movimientos y lo indica", () => {
  const rows = readCsvText("a;b;c\n1;2;3");
  const { report, detected } = analyzeRows(rows);
  assert.equal(detected, null);
  assert.equal(report.transactions.length, 0);
  assert.ok(report.missing.length > 0);
});
