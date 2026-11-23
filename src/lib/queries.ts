import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface OfferRow {
  id: string;
  short_id: string;
  title: string;
  company_name: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
  distance_km: number | null;
  modality: "presencial" | "remoto" | "hibrido" | "no_verificado";
  hybrid_days_onsite: number | null;
  remote_pct: number | null;
  remote_region: string | null;
  track: "principal" | "complementario";
  category: string;
  job_type: string | null;
  contract_type: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_period: string | null;
  salary_currency: string | null;
  salary_is_estimate: boolean;
  salary_annual_min: number | null;
  salary_annual_max: number | null;
  salary_monthly_min: number | null;
  salary_monthly_max: number | null;
  net_monthly_estimate: number | null;
  technologies: string[];
  languages: string[];
  experience_years: number | null;
  seniority: string | null;
  schedule: string | null;
  schedule_fit: "si" | "parcial" | "no" | "desconocido";
  score_total: number;
  score_tech: number;
  score_experience: number;
  score_economic: number;
  score_schedule: number;
  score_geo: number;
  score_label: string;
  score_reasons: { area: string; text: string }[];
  status: "activa" | "no_verificada" | "cerrada" | "expirada";
  source_id: string;
  url: string;
  published_at: string | null;
  detected_at: string;
  last_verified_at: string | null;
  description?: string;
  tags?: string[];
  user_offers?: { status: string; favorite: boolean; notes: string | null; applied_at: string | null; next_step: string | null; next_step_at: string | null }[];
}

export const LIST_COLS =
  "id, short_id, title, company_name, city, province, country, distance_km, modality, hybrid_days_onsite, remote_pct, remote_region, track, category, job_type, contract_type, salary_min, salary_max, salary_period, salary_currency, salary_is_estimate, salary_annual_min, salary_annual_max, salary_monthly_min, salary_monthly_max, net_monthly_estimate, technologies, languages, experience_years, seniority, schedule, schedule_fit, score_total, score_tech, score_experience, score_economic, score_schedule, score_geo, score_label, score_reasons, status, source_id, url, published_at, detected_at, last_verified_at, user_offers(status, favorite, notes, applied_at, next_step, next_step_at)";

export type Filters = Record<string, string | undefined>;

export const PANELS = {
  todas: { label: "Todas", desc: "Todas las ofertas activas" },
  presencial: { label: "Presencial", desc: "Valencia y Alicante · cambio de empleo" },
  remoto: { label: "Remoto", desc: "España y Europa · cambio de empleo" },
  hibrido: { label: "Híbrido", desc: "Días de oficina, desplazamiento y % teletrabajo" },
  complementario: { label: "Complementario", desc: "Ingresos extra compatibles (tardes laborables)" },
  castings: { label: "Castings", desc: "Figuración y castings remunerados en España · sin experiencia" },
} as const;
export type Panel = keyof typeof PANELS;

export async function fetchOffers(sb: SupabaseClient, panel: Panel, f: Filters, limit = 300) {
  let q = sb.from("offers").select(LIST_COLS, { count: "exact" });

  // Paneles: el complementario se separa siempre del cambio de empleo (regla 10).
  if (panel === "castings") q = q.eq("category", "casting");
  else if (panel === "complementario") q = q.eq("track", "complementario").neq("category", "casting");
  else if (panel !== "todas") q = q.eq("track", "principal").eq("modality", panel);
  if (panel === "presencial") q = q.lte("distance_km", 150); // Valencia y Alicante (≤150 km de Xàtiva)

  const status = f.status ?? "activas";
  if (status === "activas") q = q.in("status", ["activa", "no_verificada"]);
  else if (status !== "todas") q = q.eq("status", status);

  if (f.modality) q = q.in("modality", f.modality.split(","));
  if (f.track) q = q.eq("track", f.track);
  if (f.category) q = q.in("category", f.category.split(","));
  if (f.minScore) q = q.gte("score_total", Number(f.minScore));
  if (f.minSalary) q = q.gte("salary_annual_max", Number(f.minSalary));
  if (f.maxSalary) q = q.lte("salary_annual_min", Number(f.maxSalary));
  if (f.withSalary === "1") q = q.not("salary_annual_min", "is", null).eq("salary_is_estimate", false);
  if (f.maxDist) q = q.lte("distance_km", Number(f.maxDist));
  if (f.city) q = q.ilike("city", `%${f.city.replace(/[%_,()]/g, "")}%`);
  if (f.province) q = q.ilike("province", `%${f.province.replace(/[%_,()]/g, "")}%`);
  if (f.country) q = q.or(`country.ilike.%${f.country.replace(/[%_,().]/g, "")}%,remote_region.ilike.%${f.country.replace(/[%_,().]/g, "")}%`);
  if (f.company) q = q.ilike("company_name", `%${f.company.replace(/[%_,()]/g, "")}%`);
  if (f.jobType) q = q.ilike("job_type", `%${f.jobType.replace(/[%_,()]/g, "")}%`);
  if (f.contract === "freelance") q = q.or("track.eq.complementario,contract_type.ilike.%freelance%,contract_type.ilike.%autonomo%");
  else if (f.contract) q = q.ilike("contract_type", `%${f.contract.replace(/[%_,()]/g, "")}%`);
  if (f.maxExp !== undefined && f.maxExp !== "") q = q.or(`experience_years.is.null,experience_years.lte.${Number(f.maxExp)}`);
  if (f.minExp !== undefined && f.minExp !== "") q = q.or(`experience_years.is.null,experience_years.gte.${Number(f.minExp)}`);
  if (f.tech) q = q.overlaps("technologies", f.tech.split(",").map((t) => t.trim().toLowerCase()));
  if (f.lang) q = q.contains("languages", [f.lang]);
  if (f.since) q = q.gte("detected_at", new Date(Date.now() - Number(f.since) * 86400000).toISOString());
  // Publicada: fecha de publicación de la oferta (si la fuente la da); las que no la tienen se excluyen al filtrar.
  if (f.pub) q = q.gte("published_at", new Date(Date.now() - Number(f.pub) * 86400000).toISOString());
  // Tarifa mínima por hora (complementario): aproximada con 1.760 h/año.
  if (f.minHourly) q = q.gte("salary_annual_max", Number(f.minHourly) * 1760);
  if (f.schedule) q = q.in("schedule_fit", f.schedule.split(","));
  if (f.q) q = q.textSearch("search_text", f.q.trim().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}.+#]/gu, "")).filter(Boolean).join(" & "), { config: "spanish" });

  const sort = f.sort ?? "score";
  if (sort === "score") q = q.order("score_total", { ascending: false });
  else if (sort === "salary") q = q.order("salary_annual_max", { ascending: false, nullsFirst: false });
  else if (sort === "distance") q = q.order("distance_km", { ascending: true, nullsFirst: false });
  else q = q.order("detected_at", { ascending: false });
  q = q.order("detected_at", { ascending: false }).limit(limit);

  const { data, count, error } = await q;
  if (error) throw new Error(error.message);
  return { offers: (data ?? []) as unknown as OfferRow[], count: count ?? 0 };
}
