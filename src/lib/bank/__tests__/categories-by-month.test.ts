import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDashboard } from "../analytics";

const row = (id: string, date: string, amountCents: number, category: string) => ({ id, accountId: "imagin" as const, date, description: id, amountCents, category, balanceCents: null, transferOverride: null });

test("gastos por categoría de cada mes, con todas las categorías", () => {
  const rows = [
    row("a", "2026-11-03", -1000, "supermercado"),
    row("b", "2026-11-05", -500, "restaurantes"),
    row("c", "2026-11-06", -200, "transporte"),
    row("d", "2026-11-07", 5000, "nomina"),
    row("e", "2026-10-02", -300, "ocio"),
  ];
  const d = buildDashboard(rows, new Date(2026, 10, 26));
  assert.deepEqual(d.categoriesByMonth["2026-11"].map((c) => c.category), ["supermercado", "restaurantes", "transporte"]);
  assert.deepEqual(d.categoriesByMonth["2026-10"], [{ category: "ocio", spent: 3 }]);
  assert.equal(d.categoriesThisMonth.length, 3);
});
