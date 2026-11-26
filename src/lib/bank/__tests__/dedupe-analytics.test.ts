import { test } from "node:test";
import assert from "node:assert/strict";
import { readCsvText } from "../table";
import { analyzeRows } from "../parsers";
import { buildKeys, planImport, type ExistingKey, type NewTransaction } from "../dedupe";
import { buildDashboard, detectInternalTransfers, type Row } from "../analytics";
import { IMAGIN_CSV, N26_CSV } from "./fixtures";

const toExisting = (rows: NewTransaction[], prefix: string): ExistingKey[] =>
  rows.map((r, i) => ({
    id: `${prefix}-${i}`,
    accountId: r.accountId,
    date: r.date,
    amountCents: r.amountCents,
    description: r.description,
    fingerprint: r.fingerprint,
    refKey: r.refKey,
  }));

test("claves: movimientos idénticos en el mismo archivo se numeran y no se confunden", () => {
  const { report } = analyzeRows(readCsvText(N26_CSV));
  const keys = buildKeys(report.transactions);
  assert.notEqual(keys[2].fingerprint, keys[3].fingerprint);
  assert.match(keys[2].fingerprint, /#1$/);
  assert.match(keys[3].fingerprint, /#2$/);
});

test("reimportar el mismo extracto no duplica nada", () => {
  const first = buildKeys(analyzeRows(readCsvText(IMAGIN_CSV)).report.transactions);
  const existing = toExisting(first, "old");
  const again = buildKeys(analyzeRows(readCsvText(IMAGIN_CSV)).report.transactions);
  const plan = planImport(again, existing);
  assert.equal(plan.insert.length, 0);
  assert.equal(plan.duplicates.length, first.length);
});

test("periodos solapados: solo entran los movimientos nuevos", () => {
  const all = buildKeys(analyzeRows(readCsvText(IMAGIN_CSV)).report.transactions);
  const existing = toExisting(all.slice(0, 3), "old"); // ya estaban los 3 primeros
  const plan = planImport(all, existing);
  assert.equal(plan.duplicates.length, 3);
  assert.equal(plan.insert.length, all.length - 3);
});

test("posible duplicado: misma cuenta, fecha e importe pero otro concepto; se importa pero se marca", () => {
  const base = buildKeys(analyzeRows(readCsvText(IMAGIN_CSV)).report.transactions);
  const existing: ExistingKey[] = [
    { id: "x", accountId: "imagin", date: "2026-01-05", amountCents: 185000, description: "NOMINA ANTERIOR", fingerprint: "otra-huella#1", refKey: null },
  ];
  const plan = planImport(base, existing);
  assert.equal(plan.possible.length, 1);
  assert.equal(plan.possible[0].incoming.description, "NOMINA EMPRESA EJEMPLO SL");
  assert.ok(plan.insert.some((r) => r.description === "NOMINA EMPRESA EJEMPLO SL"), "por defecto se importa");
});

test("referencia única: coincide aunque cambie el concepto", () => {
  const rows = buildKeys(analyzeRows(readCsvText(N26_CSV)).report.transactions);
  const withRef = rows[0];
  assert.ok(withRef.refKey, "tiene referencia");
  const existing: ExistingKey[] = [
    { id: "r", accountId: "n26", date: withRef.date, amountCents: withRef.amountCents, description: "otro texto", fingerprint: "distinta#1", refKey: withRef.refKey },
  ];
  const plan = planImport([withRef], existing);
  assert.equal(plan.duplicates.length, 1);
  assert.equal(plan.insert.length, 0);
});

const ROW = (p: Partial<Row> & Pick<Row, "id" | "accountId" | "date" | "amountCents">): Row => ({
  description: "",
  category: "otros",
  balanceCents: null,
  transferOverride: null,
  ...p,
});

test("transferencias propias: se emparejan con pista en el concepto; compras con devolución no", () => {
  const rows: Row[] = [
    ROW({ id: "a", accountId: "imagin", date: "2026-01-09", amountCents: -30000, description: "TRASPASO A N26 PROPIA" }),
    ROW({ id: "b", accountId: "n26", date: "2026-01-09", amountCents: 30000, description: "Ingreso" }),
    ROW({ id: "c", accountId: "n26", date: "2026-02-01", amountCents: -5000, description: "Amazon" }),
    ROW({ id: "d", accountId: "imagin", date: "2026-02-02", amountCents: 5000, description: "Devolucion pedido" }),
  ];
  const pairs = detectInternalTransfers(rows);
  assert.deepEqual([...pairs].sort(), ["a", "b"]);
});

test("transferencia propia no cuenta como ingreso ni gasto; la decisión manual manda", () => {
  const rows: Row[] = [
    ROW({ id: "nom", accountId: "imagin", date: "2026-01-05", amountCents: 185000, description: "NOMINA", category: "nomina", balanceCents: 267195 + 30000 }),
    ROW({ id: "luz", accountId: "imagin", date: "2026-01-06", amountCents: -6425, description: "RECIBO LUZ", category: "suministros" }),
    ROW({ id: "t1", accountId: "imagin", date: "2026-01-09", amountCents: -30000, description: "TRASPASO A N26", category: "transferencias", balanceCents: 267195 }),
    ROW({ id: "t2", accountId: "n26", date: "2026-01-09", amountCents: 30000, description: "Transfer from imagin", category: "transferencias" }),
    ROW({ id: "bizum", accountId: "n26", date: "2026-01-15", amountCents: -2000, description: "Bizum a amigo", category: "transferencias" }),
  ];
  const d = buildDashboard(rows, new Date("2026-02-15T12:00:00"));
  const jan = d.months.find((m) => m.month === "2026-01");
  assert.ok(jan);
  assert.equal(jan.income, 1850);
  assert.equal(jan.expenses, 64.25 + 20); // luz + bizum; el traspaso propio no cuenta
  assert.equal(d.transfersExcluded, 2);
  assert.equal(d.totalBalance, 2671.95);

  const manual: Row[] = rows.map((r) => (r.id === "bizum" ? { ...r, transferOverride: true } : r));
  const d2 = buildDashboard(manual, new Date("2026-02-15T12:00:00"));
  assert.equal(d2.months.find((m) => m.month === "2026-01")?.expenses, 64.25);
});

test("saldo total: solo con saldos conocidos; null si no hay ninguno", () => {
  const none = buildDashboard([ROW({ id: "x", accountId: "n26", date: "2026-01-01", amountCents: 100 })], new Date("2026-02-01"));
  assert.equal(none.totalBalance, null);
});
