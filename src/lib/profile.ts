import type { Preferences, SkillLevel } from "./types";

/**
 * Perfil profesional estructurado — fuente: CV_Jaume_Tuset_2026.pdf (oct-2026).
 * Sin datos de contacto: este archivo se versiona y no debe exponer información personal.
 * El nivel refleja el CV, no el deseo: "exposicion" = formación o proyectos puntuales.
 */
export const HOME = { name: "Xàtiva", lat: 38.9904, lon: -0.5186 };

/** Meses de experiencia profesional como desarrollador (abr-2024→feb-2025 + jul-2025→hoy). */
export function devExperienceYears(now = new Date()): number {
  const m1 = 11; // Sanganxa – La Caja de Pensar
  const start2 = new Date("2025-07-01");
  const m2 = Math.max(0, (now.getFullYear() - start2.getFullYear()) * 12 + now.getMonth() - start2.getMonth());
  return Math.round(((m1 + m2) / 12) * 10) / 10;
}

export const SKILLS: Record<string, SkillLevel> = {
  // Experiencia profesional demostrada en el CV
  wordpress: "profesional",
  elementor: "profesional",
  woocommerce: "profesional",
  prestashop: "profesional",
  php: "profesional",
  mysql: "profesional",
  sql: "profesional",
  html: "profesional",
  css: "profesional",
  javascript: "profesional",
  "seo": "profesional",
  hosting: "profesional",
  plesk: "profesional",
  odoo: "profesional",
  "migracion de datos": "profesional",
  git: "profesional",
  "soporte remoto": "profesional",
  // Uso real pero sin años de especialización
  react: "medio",
  "node.js": "medio",
  laravel: "medio",
  "api rest": "medio",
  kotlin: "medio",
  android: "medio",
  supabase: "medio",
  firebase: "medio",
  shopify: "medio",
  bootstrap: "medio",
  excel: "medio",
  "google analytics": "medio",
  erp: "medio",
  photoshop: "medio",
  // Solo exposición (CV: "sin especialización profunda aún")
  typescript: "exposicion",
  java: "exposicion",
  python: "exposicion",
  angular: "exposicion",
  "spring boot": "exposicion",
  symfony: "exposicion",
  azure: "exposicion",
  aws: "exposicion",
  docker: "exposicion",
  bash: "exposicion",
  powershell: "exposicion",
  "c++": "exposicion",
  linux: "exposicion",
};

export const LANGUAGES_SPOKEN = ["español", "catalán", "inglés"];

export const DEFAULT_PREFERENCES: Preferences = {
  maxDistanceKm: 50,
  minSalaryAnnual: 24000,
  minMonthlyExtra: 600,
  priorityTechs: ["wordpress", "prestashop", "php", "laravel", "react", "node.js", "odoo"],
  modalities: ["presencial", "remoto", "hibrido"],
  categories: ["desarrollo", "sistemas_soporte", "erp_datos", "ecommerce_marketing", "complementario_digital", "otros"],
  languages: ["español", "inglés"],
  excludedCompanies: ["metálicas julio garcía", "jg señalización"],
  excludedKeywords: ["carretiller", "señalización vial", "señalética"],
  sourcesEnabled: ["remotive", "jobicy", "himalayas", "remoteok", "arbeitnow", "weworkremotely", "workingnomads", "castings", "adzuna", "jooble", "infojobs", "rss", "manual"],
  remoteRegions: ["spain", "europe", "worldwide"],
  searchTerms: [],
  includeNonTech: true,
  nonTechTerms: ["camarero", "ayudante de cocina", "dependiente", "recepcionista", "auxiliar administrativo"],
  localPlaces: ["Xàtiva", "Valencia", "Alicante"],
  customFeeds: [],
  castingProfile: { enabled: true, age: 27, gender: "hombre", spanish: true },
  minScoreToStore: 45,
  notify: {
    dailySummary: true,
    newOffers: true,
    highMatch: true,
    salary: true,
    closing: true,
    failures: true,
    email: true,
    push: true,
  },
  salaryAlertAnnual: 30000,
};

/** Disponibilidad real. Objetivo B: solo tardes laborables; jueves desde 18:30; findes ocupados (reparto 11-20). */
export const AVAILABILITY = {
  mainJob: { days: [1, 2, 3, 4, 5], from: "07:00", to: "15:00" },
  secondJob: { days: [6, 0], from: "11:00", to: "20:00" },
  extraWindows: [
    { days: [1, 2, 3, 5], from: "16:00", to: "21:00" },
    { days: [4], from: "18:30", to: "21:00" },
  ],
  /** Horas extra/mes realistas para objetivo B (≈ 4 tardes × 2,5 h × 4,3 semanas). */
  realisticExtraHoursMonth: 40,
};

/** Fusiona preferencias guardadas con los valores por defecto (campos nuevos incluidos). */
export function mergePreferences(stored: Partial<Preferences> | null | undefined): Preferences {
  const s = stored ?? {};
  const merged = { ...DEFAULT_PREFERENCES, ...s, notify: { ...DEFAULT_PREFERENCES.notify, ...(s.notify ?? {}) }, castingProfile: { ...DEFAULT_PREFERENCES.castingProfile, ...(s.castingProfile ?? {}) } };
  // Fuentes nuevas que aún no existían cuando se guardaron las preferencias: activas por defecto.
  const known: string[] = s.knownSources ?? ["remotive", "jobicy", "himalayas", "remoteok", "arbeitnow", "adzuna", "jooble", "infojobs", "rss", "manual"];
  const added = DEFAULT_PREFERENCES.sourcesEnabled.filter((x) => !known.includes(x) && !merged.sourcesEnabled.includes(x));
  return { ...merged, sourcesEnabled: [...merged.sourcesEnabled, ...added], knownSources: DEFAULT_PREFERENCES.sourcesEnabled };
}
