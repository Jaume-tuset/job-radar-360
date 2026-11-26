import { test } from "node:test";
import assert from "node:assert/strict";
import { exerciseInputSchema, moveItem, routineStructureSchema } from "../validation";

const baseExercise = {
  name: "Press de banca",
  primaryMuscle: "pecho",
  secondaryMuscles: ["triceps"],
  equipment: "barra",
  instructions: null,
  technicalNotes: null,
  videoUrl: null,
  defaultRestSeconds: 120,
  defaultRepMin: 5,
  defaultRepMax: 8,
};

test("ejercicio válido pasa; nombre vacío y rango de reps invertido se rechazan", () => {
  assert.equal(exerciseInputSchema.safeParse(baseExercise).success, true);
  assert.equal(exerciseInputSchema.safeParse({ ...baseExercise, name: "   " }).success, false);
  assert.equal(exerciseInputSchema.safeParse({ ...baseExercise, defaultRepMin: 10, defaultRepMax: 6 }).success, false);
});

test("músculo o equipamiento fuera del catálogo se rechazan", () => {
  assert.equal(exerciseInputSchema.safeParse({ ...baseExercise, primaryMuscle: "cola" }).success, false);
  assert.equal(exerciseInputSchema.safeParse({ ...baseExercise, equipment: "láser" }).success, false);
});

test("el vídeo debe ser un enlace http(s); vacío se guarda como null", () => {
  assert.equal(exerciseInputSchema.safeParse({ ...baseExercise, videoUrl: "javascript:alert(1)" }).success, false);
  const ok = exerciseInputSchema.parse({ ...baseExercise, videoUrl: "" });
  assert.equal(ok.videoUrl, null);
});

const target = {
  exerciseId: null,
  exerciseName: "Sentadilla",
  primaryMuscle: "cuadriceps",
  targetSets: 3,
  targetRepsMin: 5,
  targetRepsMax: 8,
  targetWeightKg: null,
  targetRir: 2,
  restSeconds: 180,
  notes: null,
};

test("estructura de rutina: objetivos coherentes y días con nombre", () => {
  const ok = routineStructureSchema.safeParse({ name: "Full Body A", description: null, days: [{ name: "A", exercises: [target] }] });
  assert.equal(ok.success, true);
  const badReps = routineStructureSchema.safeParse({ name: "X", description: null, days: [{ name: "A", exercises: [{ ...target, targetRepsMin: 12, targetRepsMax: 8 }] }] });
  assert.equal(badReps.success, false);
  const noDayName = routineStructureSchema.safeParse({ name: "X", description: null, days: [{ name: "", exercises: [] }] });
  assert.equal(noDayName.success, false);
});

test("reordenar: mueve sin mutar el original y mantiene todos los elementos", () => {
  const a = ["a", "b", "c", "d"];
  assert.deepEqual(moveItem(a, 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moveItem(a, 3, 0), ["d", "a", "b", "c"]);
  assert.deepEqual(a, ["a", "b", "c", "d"]);
  assert.deepEqual(moveItem(a, 1, 1), ["a", "b", "c", "d"]);
  assert.deepEqual(moveItem(a, 9, 0), ["a", "b", "c", "d"]);
});
