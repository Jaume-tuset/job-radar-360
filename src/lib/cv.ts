import { z } from "zod";
import { PROFILE_ANALYSIS } from "./profile-analysis";
import { SKILLS } from "./profile";

const s = (max = 300) => z.string().max(max).default("");

export const cvSchema = z.object({
  personal: z.object({
    name: s(120),
    headline: s(200),
    email: s(120),
    phone: s(40),
    city: s(120),
    website: s(200),
    summary: s(1500),
  }),
  experience: z
    .array(z.object({ company: s(160), role: s(160), period: s(60), description: s(1500) }))
    .max(30)
    .default([]),
  education: z
    .array(z.object({ title: s(200), school: s(160), period: s(60) }))
    .max(20)
    .default([]),
  skills: z.array(z.string().max(60)).max(60).default([]),
  languages: z
    .array(z.object({ name: s(60), level: s(60) }))
    .max(10)
    .default([]),
  certifications: z
    .array(z.object({ name: s(200), year: s(20) }))
    .max(30)
    .default([]),
});

export type CvData = z.infer<typeof cvSchema>;

/** CV inicial: vacío en datos personales (los pones tú) y con lo que ya sabemos de tu experiencia y formación. */
export function defaultCv(): CvData {
  return {
    personal: { name: "", headline: "Desarrollador web full stack junior-intermedio", email: "", phone: "", city: "Xàtiva (Valencia)", website: "", summary: "" },
    experience: PROFILE_ANALYSIS.experience.map((e) => ({
      company: e.company,
      role: e.role,
      period: e.period,
      description: e.points.map((p) => `• ${p}`).join("\n"),
    })),
    education: [{ title: "CFGS Desarrollo de Aplicaciones Web (DAW)", school: "IES Lluís Simarro, Xàtiva", period: "2024" }],
    skills: Object.entries(SKILLS)
      .filter(([, lvl]) => lvl === "profesional" || lvl === "medio")
      .map(([k]) => k),
    languages: [
      { name: "Español", level: "Nativo" },
      { name: "Inglés", level: "B2" },
    ],
    certifications: [],
  };
}

/** Valida lo guardado; si algo no cuadra devuelve null y se usa el CV inicial. */
export function parseCv(raw: unknown): CvData | null {
  const r = cvSchema.safeParse(raw);
  return r.success ? r.data : null;
}
