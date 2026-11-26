/** Constantes del dominio de entrenamiento. Deben coincidir con los CHECK de la migración 0013. */

export const MUSCLES = [
  ["pecho", "Pecho"], ["espalda", "Espalda"], ["hombros", "Hombros"], ["biceps", "Bíceps"], ["triceps", "Tríceps"],
  ["cuadriceps", "Cuádriceps"], ["isquiotibiales", "Isquiotibiales"], ["gluteos", "Glúteos"], ["gemelos", "Gemelos"],
  ["abdominales", "Abdominales"], ["antebrazos", "Antebrazos"], ["cardio", "Cardio"],
] as const;

export type Muscle = (typeof MUSCLES)[number][0];

export const EQUIPMENT = [
  ["mancuernas", "Mancuernas"], ["barra", "Barra"], ["maquina", "Máquina"], ["polea", "Polea"], ["peso_corporal", "Peso corporal"],
  ["bandas", "Bandas elásticas"], ["kettlebell", "Kettlebell"], ["otro", "Otro"],
] as const;

export type Equipment = (typeof EQUIPMENT)[number][0];

export const MUSCLE_LABEL = Object.fromEntries(MUSCLES) as Record<Muscle, string>;
export const EQUIPMENT_LABEL = Object.fromEntries(EQUIPMENT) as Record<Equipment, string>;

export const MUSCLE_SET = new Set<string>(MUSCLES.map(([k]) => k));
export const EQUIPMENT_SET = new Set<string>(EQUIPMENT.map(([k]) => k));

/** Plantilla inicial editable (Full Body A/B/C). El usuario puede cambiarla por completo. */
export const FULL_BODY_TEMPLATE = {
  name: "Full Body A/B/C (plantilla VivaGym)",
  days: [
    { name: "A", exercises: ["Sentadilla con barra", "Press de banca", "Remo con barra", "Curl de bíceps con mancuernas", "Plancha"] },
    { name: "B", exercises: ["Peso muerto convencional", "Press militar con mancuernas", "Jalón al pecho en polea", "Extensión de tríceps en polea", "Elevación de gemelos de pie"] },
    { name: "C", exercises: ["Prensa de piernas", "Press inclinado con mancuernas", "Dominadas", "Elevaciones laterales", "Hip thrust con barra"] },
  ],
} as const;
