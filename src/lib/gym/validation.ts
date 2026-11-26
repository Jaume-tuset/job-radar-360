import { z } from "zod";
import { EQUIPMENT, MUSCLES } from "./catalog";

const muscleKeys = MUSCLES.map(([k]) => k) as [string, ...string[]];
const equipmentKeys = EQUIPMENT.map(([k]) => k) as [string, ...string[]];

const optText = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));

export const exerciseInputSchema = z
  .object({
    name: z.string().trim().min(1, "Pon un nombre al ejercicio.").max(120),
    primaryMuscle: z.enum(muscleKeys),
    secondaryMuscles: z.array(z.enum(muscleKeys)).max(6).default([]),
    equipment: z.enum(equipmentKeys),
    instructions: optText(3000),
    technicalNotes: optText(1000),
    videoUrl: z
      .string()
      .trim()
      .max(300)
      .optional()
      .nullable()
      .transform((v) => (v ? v : null))
      .refine((v) => v == null || /^https?:\/\//.test(v), "El enlace debe empezar por http:// o https://"),
    defaultRestSeconds: z.number().int().min(0).max(1800).nullable(),
    defaultRepMin: z.number().int().min(1).max(999).nullable(),
    defaultRepMax: z.number().int().min(1).max(999).nullable(),
  })
  .refine((v) => v.defaultRepMin == null || v.defaultRepMax == null || v.defaultRepMin <= v.defaultRepMax, {
    message: "El mínimo de repeticiones no puede superar al máximo.",
    path: ["defaultRepMax"],
  });

export type ExerciseInput = z.infer<typeof exerciseInputSchema>;

export const routineTargetSchema = z
  .object({
    exerciseId: z.string().uuid().nullable(),
    exerciseName: z.string().trim().min(1).max(120),
    primaryMuscle: z.enum(muscleKeys),
    targetSets: z.number().int().min(1).max(20),
    targetRepsMin: z.number().int().min(1).max(999),
    targetRepsMax: z.number().int().min(1).max(999),
    targetWeightKg: z.number().min(0).max(1000).nullable(),
    targetRir: z.number().int().min(0).max(10).nullable(),
    restSeconds: z.number().int().min(0).max(1800),
    notes: optText(500),
  })
  .refine((v) => v.targetRepsMin <= v.targetRepsMax, { message: "Repeticiones: el mínimo no puede superar al máximo.", path: ["targetRepsMax"] });

export const routineStructureSchema = z.object({
  name: z.string().trim().min(1, "Pon un nombre a la rutina.").max(120),
  description: optText(1000),
  days: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Cada día necesita nombre.").max(80),
        exercises: z.array(routineTargetSchema).max(60),
      }),
    )
    .max(14),
});

export type RoutineStructure = z.infer<typeof routineStructureSchema>;
export type RoutineTarget = z.infer<typeof routineTargetSchema>;

/** Mueve un elemento de una posición a otra sin mutar el array original. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const copy = [...items];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}
