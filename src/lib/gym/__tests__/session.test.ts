import { test } from "node:test";
import assert from "node:assert/strict";
import { elapsedSeconds, formatClock, newRecords, sessionRecords } from "../session";
import type { SetResult } from "../metrics";

const at = (iso: string) => iso;
const S = (weightKg: number | null, reps: number | null, completed = true): SetResult => ({ weightKg, reps, rir: null, completed });

test("cronómetro: descuenta pausas acumuladas y la pausa en curso", () => {
  const start = at("2026-11-24T10:00:00Z");
  assert.equal(elapsedSeconds({ startedAt: start, pausedSeconds: 0, pausedAt: null, endedAt: null }, new Date("2026-11-24T10:05:00Z")), 300);
  // 2 min de pausa ya cerrada
  assert.equal(elapsedSeconds({ startedAt: start, pausedSeconds: 120, pausedAt: null, endedAt: null }, new Date("2026-11-24T10:05:00Z")), 180);
  // pausado desde 10:04 hasta ahora (10:05): no suma ese minuto
  assert.equal(elapsedSeconds({ startedAt: start, pausedSeconds: 0, pausedAt: at("2026-11-24T10:04:00Z"), endedAt: null }, new Date("2026-11-24T10:05:00Z")), 240);
});

test("cronómetro: una sesión terminada se congela en su duración", () => {
  const state = { startedAt: "2026-11-24T10:00:00Z", pausedSeconds: 60, pausedAt: null, endedAt: "2026-11-24T11:00:00Z" };
  assert.equal(elapsedSeconds(state, new Date("2030-01-01T00:00:00Z")), 3540);
});

test("cronómetro: fechas inválidas o futuras dan 0 en vez de valores absurdos", () => {
  assert.equal(elapsedSeconds({ startedAt: "no es fecha", pausedSeconds: 0, pausedAt: null, endedAt: null }), 0);
  assert.equal(elapsedSeconds({ startedAt: "2026-11-24T10:10:00Z", pausedSeconds: 0, pausedAt: null, endedAt: null }, new Date("2026-11-24T10:00:00Z")), 0);
});

test("formato del cronómetro", () => {
  assert.equal(formatClock(65), "01:05");
  assert.equal(formatClock(3725), "1:02:05");
  assert.equal(formatClock(-4), "00:00");
});

test("récords: peso máximo, 1RM, volumen de serie; ignora series no completadas", () => {
  const recs = sessionRecords([
    { name: "Press de banca", sets: [S(80, 5), S(85, 3), S(100, 1, false)] },
  ]);
  const byKind = Object.fromEntries(recs.map((r) => [r.kind, r]));
  assert.equal(byKind.max_weight.value, 85);
  assert.equal(byKind.e1rm.value, 93.5); // 85 × (1 + 3/30) = 93.5; la serie 80×5 da 93.33
  assert.equal(byKind.set_volume.value, 400); // 80×5 = 400 > 85×3 = 255
});

test("récords: ejercicio sin peso (peso corporal) usa repeticiones", () => {
  const recs = sessionRecords([{ name: "Dominadas", sets: [S(null, 8), S(null, 10)] }]);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].kind, "max_reps");
  assert.equal(recs[0].value, 10);
});

test("récords: solo cuentan los que superan la marca guardada", () => {
  const cands = sessionRecords([{ name: "Press de banca", sets: [S(85, 3)] }]);
  const prev = new Map([["Press de banca|max_weight", 90]]);
  const fresh = newRecords(cands, prev);
  assert.ok(!fresh.some((r) => r.kind === "max_weight"), "85 kg no supera 90 kg");
  assert.ok(fresh.some((r) => r.kind === "set_volume"), "sin marca previa, el volumen sí es récord");
});
