import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateOneRepMax, exerciseVolume, setVolume, suggestProgression, weekKey, type SetResult } from "../metrics";

const S = (weightKg: number, reps: number, rir: number | null = 2, completed = true): SetResult => ({ weightKg, reps, rir, completed });
const target = { repsMin: 8, repsMax: 12, targetRir: 2, targetSets: 3 };

test("1RM estimado solo con 1-10 repeticiones", () => {
  assert.equal(estimateOneRepMax(100, 5), 116.67);
  assert.equal(estimateOneRepMax(100, 1), 103.33);
  assert.equal(estimateOneRepMax(100, 15), null);
  assert.equal(estimateOneRepMax(0, 5), null);
});

test("volumen: solo series completadas con peso y repeticiones", () => {
  assert.equal(setVolume(S(80, 8)), 640);
  assert.equal(setVolume(S(80, 8, 2, false)), 0);
  assert.equal(setVolume({ weightKg: null, reps: 8, rir: null, completed: true }), 0);
  assert.equal(exerciseVolume([S(80, 8), S(80, 6), S(60, 10, null, false)]), 640 + 480);
});

test("progresión: sugiere subir solo si todas las series llegan al máximo con el RIR objetivo", () => {
  assert.equal(suggestProgression([S(60, 12, 2), S(60, 12, 3), S(60, 12, 2)], target).kind, "increase");
  assert.equal(suggestProgression([S(60, 12, 1), S(60, 12, 2), S(60, 12, 2)], target).kind, "hold");
  assert.equal(suggestProgression([S(60, 10), S(60, 9), S(60, 12)], target).kind, "hold");
});

test("progresión: reduce si alguna serie baja del mínimo, e insuficiente sin datos", () => {
  assert.equal(suggestProgression([S(60, 7), S(60, 9), S(60, 12)], target).kind, "reduce");
  assert.equal(suggestProgression([S(60, 12), S(60, 12)], target).kind, "insufficient");
  assert.equal(suggestProgression([S(null as unknown as number, 12), S(60, 12), S(60, 12)], target).kind, "insufficient");
});

test("progresión nunca propone un peso concreto: la decisión queda en el usuario", () => {
  const adv = suggestProgression([S(60, 12, 2), S(60, 12, 2), S(60, 12, 2)], target);
  assert.equal(adv.kind, "increase");
  if (adv.kind === "increase") assert.equal(adv.suggestedWeightKg, null);
});

test("semana ISO: el lunes inicia la semana", () => {
  assert.equal(weekKey("2026-11-23"), "2026-11-23"); // lunes
  assert.equal(weekKey("2026-11-29"), "2026-11-23"); // domingo de la misma semana
  assert.equal(weekKey("2026-11-30"), "2026-11-30");
});
