import { test } from "node:test";
import assert from "node:assert/strict";
import { compareSessions, exerciseHistory, exerciseIndex, overview, sessionVolume, shiftWeek, weeklyActivity, type StatSession } from "../stats";

const set = (w: number | null, r: number | null, completed = true) => ({ weightKg: w, reps: r, rir: 2, completed });
const sess = (id: string, startedAt: string, exercises: StatSession["exercises"], durationSeconds = 3600): StatSession => ({ id, name: id, startedAt, durationSeconds, exercises });

const S1 = sess("s1", "2026-11-23T10:00:00Z", [{ name: "Sentadilla", muscle: "cuadriceps", sets: [set(60, 8), set(60, 8), set(70, 5, false)] }]); // lunes
const S2 = sess("s2", "2026-11-19T10:00:00Z", [{ name: "Sentadilla", muscle: "cuadriceps", sets: [set(55, 10)] }, { name: "Remo", muscle: "espalda", sets: [set(40, 8)] }]); // jueves semana anterior
const S3 = sess("s3", "2026-11-16T10:00:00Z", [{ name: "Remo", muscle: "espalda", sets: [set(40, 8)] }]); // lunes hace 2 semanas

test("volumen: solo series completadas con peso y reps", () => {
  assert.equal(sessionVolume(S1), 60 * 8 * 2);
});

test("resumen semanal: cuenta solo la semana en curso", () => {
  // 2026-11-24 es martes; la semana ISO empieza el lunes 23.
  const o = overview([S1, S2, S3], new Date("2026-11-24T12:00:00Z"));
  assert.equal(o.week, "2026-11-23");
  assert.equal(o.sessions, 1);
  assert.equal(o.sets, 2);
  assert.equal(o.exercises, 1);
  assert.equal(o.volume, 960);
  assert.equal(o.seconds, 3600);
  assert.equal(o.lastSession?.id, "s1");
});

test("racha: semanas consecutivas con sesión; no se rompe si la semana actual aún está vacía", () => {
  // Semana actual (23) tiene S1; anterior (16) tiene S3; la del 9 no tiene nada => racha = 2 semanas (23 y 16 no son consecutivas con 9)
  const withCurrent = overview([S1, S2, S3], new Date("2026-11-24T12:00:00Z"));
  assert.equal(withCurrent.streakWeeks, 2); // semanas 23 y 16 tienen sesión; semana 9 no
  // Lunes 30 sin sesiones aún: la racha cuenta desde la semana 23 hacia atrás
  const monday = overview([S1, S2, S3], new Date("2026-11-30T09:00:00Z"));
  assert.equal(monday.streakWeeks, 2);
});

test("actividad semanal incluye semanas vacías y en orden cronológico", () => {
  const act = weeklyActivity([S1, S2, S3], 4, new Date("2026-11-24T12:00:00Z"));
  assert.equal(act.length, 4);
  assert.equal(act[0].week, "2026-11-02");
  assert.equal(act[3].week, "2026-11-23");
  assert.equal(act[3].sessions, 1);
  assert.equal(act[2].sessions, 2); // semana 16: S2 (jueves) y S3 (lunes)
  assert.equal(act[0].sessions, 0);
});

test("historial de un ejercicio: ordenado por fecha y con 1RM solo de series 1-10", () => {
  const pts = exerciseHistory([S1, S2, S3], "Sentadilla");
  assert.deepEqual(pts.map((p) => p.sessionId), ["s2", "s1"]);
  assert.equal(pts[1].maxWeight, 60);
  assert.equal(pts[1].volume, 960);
  assert.equal(pts[0].e1rm, 73.33);
  assert.equal(exerciseHistory([S1], "Peso muerto").length, 0);
});

test("índice de ejercicios: cuenta sesiones con series completadas", () => {
  const idx = exerciseIndex([S1, S2, S3]);
  assert.deepEqual(idx.map((x) => [x.name, x.count]), [["Remo", 2], ["Sentadilla", 2]]);
});

test("comparación entre dos sesiones: ejercicios comunes y exclusivos", () => {
  const cmp = compareSessions(S1, S2);
  const sq = cmp.find((c) => c.name === "Sentadilla");
  assert.ok(sq?.a && sq?.b);
  assert.equal(cmp.find((c) => c.name === "Remo")?.a, null);
});

test("shiftWeek mueve semanas en ambos sentidos", () => {
  assert.equal(shiftWeek("2026-11-23", -1), "2026-11-16");
  assert.equal(shiftWeek("2026-12-28", 1), "2027-01-04");
});
