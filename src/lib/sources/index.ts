import { parseSalaryText } from "../salary";
import type { RawOffer } from "../types";
import { QUERIES_EN, QUERIES_ES, fetchJson, isoOrNull, stripHtml } from "./http";

export interface SourceAdapter {
  id: string;
  name: string;
  kind: "api" | "manual";
  /** Variables de entorno necesarias (vacío = sin clave). */
  env: string[];
  /** Condiciones de uso relevantes, mostradas en Configuración. */
  terms: string;
  fetch(): Promise<RawOffer[]>;
}

const base = (p: Partial<RawOffer> & Pick<RawOffer, "sourceId" | "externalId" | "title" | "url">): RawOffer => ({
  company: null,
  city: null,
  province: null,
  country: null,
  lat: null,
  lon: null,
  sourceRemote: null,
  remoteRegion: null,
  jobType: null,
  contractType: null,
  salaryMin: null,
  salaryMax: null,
  salaryPeriod: null,
  salaryCurrency: null,
  salaryIsEstimate: false,
  salaryText: null,
  tags: [],
  description: "",
  publishedAt: null,
  ...p,
});

const dedupeById = (list: RawOffer[]) => [...new Map(list.map((o) => [o.externalId, o])).values()];

/* ───────────────────────── Sin clave ───────────────────────── */

const remotive: SourceAdapter = {
  id: "remotive",
  name: "Remotive",
  kind: "api",
  env: [],
  terms: "Máx. 4 llamadas/día. Uso personal, enlazar siempre a Remotive. Ofertas con 24 h de retraso.",
  async fetch() {
    type R = { jobs: { id: number; url: string; title: string; company_name: string; category: string; tags: string[]; job_type: string; publication_date: string; candidate_required_location: string; salary: string; description: string }[] };
    const out: RawOffer[] = [];
    for (const cat of ["software-dev", "customer-support"]) {
      const j = await fetchJson<R>(`https://remotive.com/api/remote-jobs?category=${cat}`);
      for (const x of j.jobs) {
        const s = parseSalaryText(x.salary || null);
        out.push(
          base({
            sourceId: "remotive",
            externalId: String(x.id),
            title: x.title,
            company: x.company_name,
            url: x.url,
            sourceRemote: true,
            remoteRegion: x.candidate_required_location || null,
            jobType: x.job_type,
            tags: [...(x.tags ?? []), x.category],
            description: stripHtml(x.description),
            publishedAt: isoOrNull(x.publication_date),
            salaryText: x.salary || null,
            ...(s ?? {}),
          }),
        );
      }
    }
    return dedupeById(out);
  },
};

const jobicy: SourceAdapter = {
  id: "jobicy",
  name: "Jobicy",
  kind: "api",
  env: [],
  terms: "Citar Jobicy con enlace directo; el botón de candidatura debe ir a la URL original.",
  async fetch() {
    type J = { jobs?: { id: number; url: string; jobTitle: string; companyName: string; jobIndustry: string[]; jobType: string[]; jobGeo: string; jobLevel: string; jobExcerpt: string; jobDescription?: string; pubDate: string; annualSalaryMin?: number; annualSalaryMax?: number; salaryCurrency?: string }[] };
    const out: RawOffer[] = [];
    for (const q of ["geo=spain", "geo=europe&industry=dev", "geo=europe&industry=supporting"]) {
      const j = await fetchJson<J>(`https://jobicy.com/api/v2/remote-jobs?count=50&${q}`).catch(() => ({ jobs: [] }) as J);
      for (const x of j.jobs ?? []) {
        out.push(
          base({
            sourceId: "jobicy",
            externalId: String(x.id),
            title: x.jobTitle,
            company: x.companyName,
            url: x.url,
            sourceRemote: true,
            remoteRegion: x.jobGeo,
            jobType: (x.jobType ?? []).join(", "),
            tags: [...(x.jobIndustry ?? []), x.jobLevel].filter(Boolean),
            description: stripHtml(x.jobDescription ?? x.jobExcerpt),
            publishedAt: isoOrNull(x.pubDate),
            salaryMin: x.annualSalaryMin ?? null,
            salaryMax: x.annualSalaryMax ?? null,
            salaryPeriod: x.annualSalaryMin ? "anual" : null,
            salaryCurrency: x.salaryCurrency ?? null,
          }),
        );
      }
    }
    return dedupeById(out);
  },
};

const himalayas: SourceAdapter = {
  id: "himalayas",
  name: "Himalayas",
  kind: "api",
  env: [],
  terms: "API pública de búsqueda (20 resultados/página). Enlazar a la oferta original.",
  async fetch() {
    type H = { jobs: { title: string; excerpt: string; description?: string; companyName: string; employmentType: string; minSalary: number | null; maxSalary: number | null; salaryPeriod: string | null; currency: string | null; seniority: string[]; locationRestrictions: string[]; categories: string[]; pubDate: number; applicationLink: string; guid: string }[] };
    const out: RawOffer[] = [];
    for (const q of ["developer", "wordpress", "php", "support"]) {
      const j = await fetchJson<H>(`https://himalayas.app/jobs/api/search?country=spain&q=${encodeURIComponent(q)}`).catch(() => ({ jobs: [] }) as H);
      for (const x of j.jobs ?? []) {
        const per = x.salaryPeriod === "annual" ? "anual" : x.salaryPeriod === "monthly" ? "mensual" : x.salaryPeriod === "hourly" ? "hora" : null;
        out.push(
          base({
            sourceId: "himalayas",
            externalId: x.guid || x.applicationLink,
            title: x.title,
            company: x.companyName,
            url: x.applicationLink,
            sourceRemote: true,
            remoteRegion: x.locationRestrictions?.length ? x.locationRestrictions.join(", ") : "Worldwide",
            jobType: x.employmentType,
            tags: [...(x.categories ?? []), ...(x.seniority ?? [])],
            description: stripHtml(x.description ?? x.excerpt),
            publishedAt: isoOrNull(x.pubDate),
            salaryMin: x.minSalary || null,
            salaryMax: x.maxSalary || null,
            salaryPeriod: x.minSalary ? per : null,
            salaryCurrency: x.currency,
          }),
        );
      }
    }
    return dedupeById(out);
  },
};

const remoteok: SourceAdapter = {
  id: "remoteok",
  name: "Remote OK",
  kind: "api",
  env: [],
  terms: "Mencionar Remote OK y enlazar a su URL (sin nofollow).",
  async fetch() {
    type O = { id?: string; position?: string; company?: string; tags?: string[]; location?: string; url?: string; salary_min?: number; salary_max?: number; description?: string; date?: string }[];
    const j = await fetchJson<O>("https://remoteok.com/api");
    return j
      .filter((x) => x.id && x.position)
      .map((x) =>
        base({
          sourceId: "remoteok",
          externalId: String(x.id),
          title: x.position!,
          company: x.company ?? null,
          url: x.url!,
          sourceRemote: true,
          remoteRegion: x.location || "Worldwide",
          tags: x.tags ?? [],
          description: stripHtml(x.description),
          publishedAt: isoOrNull(x.date),
          salaryMin: x.salary_min || null,
          salaryMax: x.salary_max || null,
          salaryPeriod: x.salary_min ? "anual" : null,
          salaryCurrency: x.salary_min ? "USD" : null,
        }),
      );
  },
};

const arbeitnow: SourceAdapter = {
  id: "arbeitnow",
  name: "Arbeitnow",
  kind: "api",
  env: [],
  terms: "API gratuita. Mayoría de ofertas en Alemania: solo se conservan las remotas sin alemán obligatorio.",
  async fetch() {
    type A = { data: { slug: string; company_name: string; title: string; description: string; remote: boolean; url: string; tags: string[]; job_types: string[]; location: string; created_at: number }[] };
    const out: RawOffer[] = [];
    for (let page = 1; page <= 3; page++) {
      const j = await fetchJson<A>(`https://www.arbeitnow.com/api/job-board-api?page=${page}`);
      for (const x of j.data) {
        if (!x.remote) continue; // presenciales en Alemania: fuera de alcance
        out.push(
          base({
            sourceId: "arbeitnow",
            externalId: x.slug,
            title: x.title,
            company: x.company_name,
            url: x.url,
            sourceRemote: true,
            remoteRegion: x.location ? `${x.location} (Germany)` : "Germany",
            jobType: x.job_types.join(", "),
            tags: x.tags,
            description: stripHtml(x.description),
            publishedAt: isoOrNull(x.created_at),
          }),
        );
      }
    }
    return dedupeById(out);
  },
};

/* ───────────────────────── Con clave (gratuita) ───────────────────────── */

const adzuna: SourceAdapter = {
  id: "adzuna",
  name: "Adzuna España",
  kind: "api",
  env: ["ADZUNA_APP_ID", "ADZUNA_APP_KEY"],
  terms: "Plan gratuito con límite diario. Agrega InfoJobs/Indeed y otros. salary_is_predicted=1 → salario ESTIMADO por Adzuna.",
  async fetch() {
    const id = process.env.ADZUNA_APP_ID!;
    const key = process.env.ADZUNA_APP_KEY!;
    type Z = { results: { id: string; title: string; description: string; created: string; redirect_url: string; company?: { display_name?: string }; location?: { display_name?: string; area?: string[] }; latitude?: number; longitude?: number; salary_min?: number; salary_max?: number; salary_is_predicted?: string; contract_time?: string; contract_type?: string; category?: { label?: string } }[] };
    const out: RawOffer[] = [];
    const searches: [string, string][] = [];
    for (const q of QUERIES_ES) searches.push([q, "Valencia"]);
    for (const q of ["desarrollador web", "programador", "wordpress", "técnico informático", "odoo"]) searches.push([q, "Alicante"]);
    for (const q of ["desarrollador web remoto", "wordpress teletrabajo", "programador teletrabajo", "freelance wordpress", "soporte técnico remoto"]) searches.push([q, ""]);
    for (const [what, where] of searches) {
      const u = new URL("https://api.adzuna.com/v1/api/jobs/es/search/1");
      u.searchParams.set("app_id", id);
      u.searchParams.set("app_key", key);
      u.searchParams.set("results_per_page", "50");
      u.searchParams.set("what", what);
      u.searchParams.set("max_days_old", "30");
      u.searchParams.set("content-type", "application/json");
      if (where) {
        u.searchParams.set("where", where);
        u.searchParams.set("distance", "60");
      }
      const j = await fetchJson<Z>(u.toString()).catch(() => ({ results: [] }) as Z);
      for (const x of j.results) {
        const area = x.location?.area ?? [];
        const predicted = x.salary_is_predicted === "1";
        out.push(
          base({
            sourceId: "adzuna",
            externalId: x.id,
            title: stripHtml(x.title),
            company: x.company?.display_name ?? null,
            city: area[area.length - 1] ?? x.location?.display_name ?? null,
            province: area[2] ?? area[1] ?? null,
            country: "España",
            lat: x.latitude ?? null,
            lon: x.longitude ?? null,
            jobType: x.contract_time === "part_time" ? "media jornada" : x.contract_time === "full_time" ? "jornada completa" : null,
            contractType: x.contract_type === "permanent" ? "indefinido" : x.contract_type === "contract" ? "temporal" : null,
            tags: [x.category?.label ?? ""].filter(Boolean),
            description: stripHtml(x.description),
            url: x.redirect_url,
            publishedAt: isoOrNull(x.created),
            salaryMin: x.salary_min ?? null,
            salaryMax: x.salary_max ?? null,
            salaryPeriod: x.salary_min ? "anual" : null,
            salaryCurrency: x.salary_min ? "EUR" : null,
            salaryIsEstimate: predicted,
          }),
        );
      }
    }
    return dedupeById(out);
  },
};

const jooble: SourceAdapter = {
  id: "jooble",
  name: "Jooble",
  kind: "api",
  env: ["JOOBLE_API_KEY"],
  terms: "Clave gratuita bajo solicitud. Agregador (incluye portales españoles).",
  async fetch() {
    const key = process.env.JOOBLE_API_KEY!;
    type J = { jobs: { id: number | string; title: string; location: string; snippet: string; salary: string; type: string; link: string; company: string; updated: string }[] };
    const out: RawOffer[] = [];
    const searches: [string, string][] = [
      ...QUERIES_ES.slice(0, 8).map((q) => [q, "Valencia"] as [string, string]),
      ["desarrollador web", "Alicante"],
      ["programador", "Xàtiva"],
      ["teletrabajo desarrollador web", ""],
      ["freelance wordpress", ""],
    ];
    for (const [keywords, location] of searches) {
      const j = await fetchJson<J>(`https://jooble.org/api/${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords, location, radius: location ? "50" : undefined, page: "1" }),
      }).catch(() => ({ jobs: [] }) as J);
      for (const x of j.jobs ?? []) {
        const s = parseSalaryText(x.salary || null);
        out.push(
          base({
            sourceId: "jooble",
            externalId: String(x.id),
            title: stripHtml(x.title),
            company: x.company || null,
            city: x.location || null,
            country: "España",
            jobType: x.type || null,
            description: stripHtml(x.snippet),
            url: x.link,
            publishedAt: isoOrNull(x.updated),
            salaryText: x.salary || null,
            ...(s ?? {}),
          }),
        );
      }
    }
    return dedupeById(out);
  },
};

const infojobs: SourceAdapter = {
  id: "infojobs",
  name: "InfoJobs",
  kind: "api",
  env: ["INFOJOBS_CLIENT_ID", "INFOJOBS_CLIENT_SECRET"],
  terms: "API oficial (developer.infojobs.net). Requiere registrar una app; autenticación Basic.",
  async fetch() {
    const auth = Buffer.from(`${process.env.INFOJOBS_CLIENT_ID}:${process.env.INFOJOBS_CLIENT_SECRET}`).toString("base64");
    type I = { items: { id: string; title: string; province?: { value: string }; city?: string; link: string; category?: { value: string }; subcategory?: { value: string }; contractType?: { value: string }; salaryMin?: { value: string }; salaryMax?: { value: string }; salaryPeriod?: { value: string }; experienceMin?: { value: string }; workDay?: { value: string }; teleworking?: { value: string }; requirementMin?: string; published?: string; author?: { name: string } }[] };
    const out: RawOffer[] = [];
    for (const q of QUERIES_ES) {
      for (const province of ["valencia-valencia", "alicante"]) {
        const u = `https://api.infojobs.net/api/9/offer?q=${encodeURIComponent(q)}&province=${province}&maxResults=50&sinceDate=_7_DAYS`;
        const j = await fetchJson<I>(u, { headers: { Authorization: `Basic ${auth}` } }).catch(() => ({ items: [] }) as I);
        for (const x of j.items ?? []) {
          const num = (v?: { value: string }) => (v?.value ? parseFloat(v.value.replace(/\./g, "").replace(/[^\d,]/g, "").replace(",", ".")) || null : null);
          const per = x.salaryPeriod?.value?.toLowerCase() ?? "";
          const tele = x.teleworking?.value?.toLowerCase() ?? "";
          out.push(
            base({
              sourceId: "infojobs",
              externalId: x.id,
              title: x.title,
              company: x.author?.name ?? null,
              city: x.city ?? null,
              province: x.province?.value ?? null,
              country: "España",
              sourceRemote: tele.includes("solo teletrabajo") ? true : tele ? false : null,
              jobType: [x.workDay?.value, tele && `teletrabajo: ${tele}`].filter(Boolean).join(" · ") || null,
              contractType: x.contractType?.value ?? null,
              tags: [x.category?.value, x.subcategory?.value].filter(Boolean) as string[],
              description: [x.requirementMin, x.experienceMin?.value && `Experiencia mínima: ${x.experienceMin.value}`, tele.includes("hibrid") ? "Modalidad híbrida" : ""].filter(Boolean).join("\n"),
              url: x.link,
              publishedAt: isoOrNull(x.published),
              salaryMin: num(x.salaryMin),
              salaryMax: num(x.salaryMax),
              salaryPeriod: num(x.salaryMin) ? (per.includes("mes") ? "mensual" : per.includes("hora") ? "hora" : "anual") : null,
              salaryCurrency: num(x.salaryMin) ? "EUR" : null,
            }),
          );
        }
      }
    }
    return dedupeById(out);
  },
};

export const SOURCES: SourceAdapter[] = [adzuna, infojobs, jooble, remotive, jobicy, himalayas, remoteok, arbeitnow];

export function isConfigured(s: SourceAdapter): boolean {
  return s.env.every((k) => !!process.env[k]);
}


export { QUERIES_EN };
export { MANUAL_SOURCES } from "./manual";
