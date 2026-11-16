export type Modality = "presencial" | "remoto" | "hibrido" | "no_verificado";
export type Track = "principal" | "complementario";
export type Category =
  | "desarrollo"
  | "sistemas_soporte"
  | "erp_datos"
  | "ecommerce_marketing"
  | "complementario_digital"
  | "otros"
  | "casting";
export type OfferStatus = "activa" | "no_verificada" | "cerrada" | "expirada";
export type ScheduleFit = "si" | "parcial" | "no" | "desconocido";
export type SkillLevel = "profesional" | "medio" | "exposicion";
export type UserOfferStatus =
  | "pendiente"
  | "favorita"
  | "enviada"
  | "entrevista"
  | "rechazada"
  | "descartada"
  | "contratado";

/** Oferta tal como llega de una fuente, ya mapeada a campos comunes. Nada inventado: lo ausente es null. */
export interface RawOffer {
  sourceId: string;
  externalId: string;
  title: string;
  company: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
  lat: number | null;
  lon: number | null;
  /** Bandera de la propia fuente (true = remoto según la fuente). */
  sourceRemote: boolean | null;
  /** Texto de restricción geográfica para remoto ("Spain", "Europe", "USA"...). */
  remoteRegion: string | null;
  jobType: string | null; // jornada / employment type tal cual
  contractType: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: "anual" | "mensual" | "hora" | null;
  salaryCurrency: string | null;
  /** true si la fuente indica que el salario es una predicción suya, no publicado por la empresa. */
  salaryIsEstimate: boolean;
  salaryText: string | null;
  tags: string[];
  description: string;
  url: string;
  publishedAt: string | null;
}

export interface ScoreBreakdown {
  tech: number; // /35
  experience: number; // /20
  economic: number; // /20
  schedule: number; // /15
  geo: number; // /10
  total: number; // /100
  label: string;
  reasons: { area: string; text: string }[];
}

export interface NormalizedOffer extends RawOffer {
  fingerprint: string;
  modality: Modality;
  hybridDaysOnsite: number | null;
  remotePct: number | null;
  track: Track;
  category: Category;
  technologies: string[];
  experienceYears: number | null;
  seniority: "junior" | "mid" | "senior" | "lead" | null;
  languages: string[];
  schedule: string | null;
  scheduleFit: ScheduleFit;
  distanceKm: number | null;
  salaryAnnualMin: number | null;
  salaryAnnualMax: number | null;
  salaryMonthlyMin: number | null;
  salaryMonthlyMax: number | null;
  netMonthlyEstimate: number | null;
  score: ScoreBreakdown;
}

export interface CustomFeed {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
}

/** Perfil para filtrar castings/figuración (lo que piden las convocatorias). */
export interface CastingProfile {
  enabled: boolean;
  age: number;
  gender: "hombre" | "mujer";
  /** Nacionalidad española / castellano nativo. */
  spanish: boolean;
}

export interface Preferences {
  maxDistanceKm: number;
  minSalaryAnnual: number; // objetivo A
  minMonthlyExtra: number; // objetivo B
  priorityTechs: string[];
  modalities: Modality[];
  categories: Category[];
  languages: string[];
  excludedCompanies: string[];
  excludedKeywords: string[];
  sourcesEnabled: string[];
  /** Regiones aceptadas en ofertas remotas: "spain" | "europe" | "worldwide" o nombres de país libres ("portugal"). */
  remoteRegions: string[];
  /** Búsquedas técnicas adicionales para las fuentes con clave (Adzuna, Jooble, InfoJobs). */
  searchTerms: string[];
  /** Buscar también empleos no técnicos (hostelería, comercio…) cerca de casa. */
  includeNonTech: boolean;
  nonTechTerms: string[];
  /** Localidades donde buscar presencial/híbrido (además del radio desde Xàtiva). */
  localPlaces: string[];
  /** Fuentes RSS/Atom añadidas por el usuario (feeds públicos de portales o empresas). */
  customFeeds: CustomFeed[];
  castingProfile: CastingProfile;
  /** Fuentes que existían la última vez que se guardaron las preferencias (para activar las nuevas). */
  knownSources?: string[];
  minScoreToStore: number;
  notify: {
    dailySummary: boolean;
    newOffers: boolean;
    highMatch: boolean; // > 85
    salary: boolean;
    closing: boolean;
    failures: boolean;
    email: boolean;
    push: boolean;
  };
  salaryAlertAnnual: number;
}
