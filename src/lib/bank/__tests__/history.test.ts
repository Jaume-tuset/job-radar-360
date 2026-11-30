import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_FILTER, eurosToCents, filterHistory, sortHistory, totalsOf } from "../history";

const rows = [
  { accountId: "imagin", date: "2026-11-25", description: "MERCADONA POLIGON", amountCents: -1830, category: "supermercado" },
  { accountId: "imagin", date: "2026-11-24", description: "NOMINA", amountCents: 130000, category: "nomina" },
  { accountId: "n26", date: "2026-11-20", description: "Mercadona online", amountCents: -8831, category: "supermercado" },
  { accountId: "n26", date: "2026-10-03", description: "Bizum", amountCents: 500, category: "transferencias" },
];

test("filtra por categoría", () => {
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, category: "supermercado" }).length, 2);
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, category: "ocio" }).length, 0);
});

test("filtra por cuenta, texto (sin distinguir mayúsculas) y tipo", () => {
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, account: "imagin" }).length, 2);
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, text: "mercadona" }).length, 2);
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, type: "gasto" }).length, 2);
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, type: "cobro" }).length, 2);
});

test("filtra por rango de fechas (ambos extremos incluidos)", () => {
  const r = filterHistory(rows, { ...EMPTY_FILTER, from: "2026-11-01", to: "2026-11-24" });
  assert.deepEqual(r.map((t) => t.description), ["NOMINA", "Mercadona online"]);
});

test("filtra por importe usando el valor absoluto", () => {
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, minCents: 5000 }).length, 2); // 1300 € y 88,31 €
  assert.equal(filterHistory(rows, { ...EMPTY_FILTER, maxCents: 1000 }).length, 1); // solo el Bizum de 5 €
});

test("ordena por fecha o por importe, ascendente y descendente", () => {
  assert.equal(sortHistory(rows, "fecha", "desc")[0].date, "2026-11-25");
  assert.equal(sortHistory(rows, "fecha", "asc")[0].date, "2026-10-03");
  assert.equal(sortHistory(rows, "importe", "desc")[0].amountCents, 130000);
  assert.equal(sortHistory(rows, "importe", "asc")[0].amountCents, -8831);
});

test("suma gastos, cobros y neto del conjunto filtrado", () => {
  const t = totalsOf(filterHistory(rows, { ...EMPTY_FILTER, account: "imagin" }));
  assert.deepEqual(t, { gastosCents: -1830, cobrosCents: 130000, netoCents: 128170, count: 2 });
});

test("convierte importes escritos en euros", () => {
  assert.equal(eurosToCents("12,5"), 1250);
  assert.equal(eurosToCents("12.5"), 1250);
  assert.equal(eurosToCents(""), null);
  assert.equal(eurosToCents("abc"), null);
});
