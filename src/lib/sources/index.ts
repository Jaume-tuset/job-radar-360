import { parseSalaryText } from "../salary";
import type { Preferences, RawOffer } from "../types";
import { QUERIES_EN, QUERIES_ES, fetchJson, isoOrNull, stripHtml } from "./http";

export interface SourceAdapter {
  id: string;
  name: string;
  kind: "api" | "manual";
  /** Variables de entorno necesarias (vacío = sin clave). */
  env: string[];
  /** Condiciones de uso relevantes, mostradas en Fuentes. */
  terms: string;
  /** Qué cubre: remoto tecnológico, local España… */
  scope: string;
  /** Dónde pedir la clave gratuita (si hace falta). */
  signupUrl?: string;
  fetch(prefs: Preferences): Promise<RawOffer[]>;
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
  scope: "Remoto internacional (desarrollo y soporte)",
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
  scope: "Remoto España/Europa",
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
  scope: "Remoto abierto a residentes en España",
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
  scope: "Remoto internacional",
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
  scope: "Remoto (empresas alemanas)",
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
  scope: "España: presencial, híbrido y remoto (incluye hostelería y comercio)",
  signupUrl: "https://developer.adzuna.com/signup",
  terms: "Plan gratuito con límite diario. Agrega InfoJobs/Indeed y otros. salary_is_predicted=1 → salario ESTIMADO por Adzuna.",
  async fetch(prefs) {
    const id = process.env.ADZUNA_APP_ID!;
    const key = process.env.ADZUNA_APP_KEY!;
    type Z = { results: { id: string; title: string; description: string; created: string; redirect_url: string; company?: { display_name?: string }; location?: { display_name?: string; area?: string[] }; latitude?: number; longitude?: number; salary_min?: number; salary_max?: number; salary_is_predicted?: string; contract_time?: string; contract_type?: string; category?: { label?: string } }[] };
    const out: RawOffer[] = [];
    const searches = localSearches(prefs);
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
  scope: "España: presencial y remoto, muchos portales (incluye hostelería)",
  signupUrl: "https://es.jooble.org/api/about",
  terms: "Clave gratuita bajo solicitud. Agregador (incluye portales españoles).",
  async fetch(prefs) {
    const key = process.env.JOOBLE_API_KEY!;
    type J = { jobs: { id: number | string; title: string; location: string; snippet: string; salary: string; type: string; link: string; company: string; updated: string }[] };
    const out: RawOffer[] = [];
    const searches = localSearches(prefs, 30);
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
  scope: "España: Valencia y Alicante (todas las categorías)",
  signupUrl: "https://developer.infojobs.net/",
  terms: "API oficial (developer.infojobs.net). Requiere registrar una app; autenticación Basic.",
  async fetch(prefs) {
    const auth = Buffer.from(`${process.env.INFOJOBS_CLIENT_ID}:${process.env.INFOJOBS_CLIENT_SECRET}`).toString("base64");
    type I = { items: { id: string; title: string; province?: { value: string }; city?: string; link: string; category?: { value: string }; subcategory?: { value: string }; contractType?: { value: string }; salaryMin?: { value: string }; salaryMax?: { value: string }; salaryPeriod?: { value: string }; experienceMin?: { value: string }; workDay?: { value: string }; teleworking?: { value: string }; requirementMin?: string; published?: string; author?: { name: string } }[] };
    const out: RawOffer[] = [];
    const terms = [...new Set([...QUERIES_ES, ...prefs.searchTerms, ...(prefs.includeNonTech ? prefs.nonTechTerms : [])])];
    for (const q of terms) {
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

/* ───────────────────────── Remoto (sin clave) ───────────────────────── */

const weworkremotely: SourceAdapter = {
  id: "weworkremotely",
  name: "We Work Remotely",
  kind: "api",
  env: [],
  scope: "Remoto internacional (programación y soporte)",
  terms: "Feeds RSS públicos por categoría. Enlazar a la oferta original.",
  async fetch() {
    const cats = ["remote-full-stack-programming-jobs", "remote-front-end-programming-jobs", "remote-back-end-programming-jobs", "remote-customer-support-jobs", "remote-programming-jobs"];
    const out: RawOffer[] = [];
    for (const c of cats) {
      const items = await fetchFeed(`https://weworkremotely.com/categories/${c}.rss`).catch(() => []);
      for (const it of items) {
        // Título con formato "Empresa: Puesto"; la región aparece como "Headquarters"/"Region" en la descripción.
        const [company, ...rest] = it.title.split(": ");
        const region = it.description.match(/Region:\s*([^\n]+?)(?:\s{2,}|Country:|Type:|$)/i)?.[1]?.trim() ?? null;
        out.push(base({ sourceId: "weworkremotely", externalId: it.id || it.link, title: rest.length ? rest.join(": ") : it.title, company: rest.length ? company : null, url: it.link, sourceRemote: true, remoteRegion: region, description: it.description, publishedAt: it.date, tags: [c.replace(/^remote-|-jobs$/g, "")] }));
      }
    }
    return dedupeById(out);
  },
};

const workingnomads: SourceAdapter = {
  id: "workingnomads",
  name: "Working Nomads",
  kind: "api",
  env: [],
  scope: "Remoto internacional",
  terms: "API pública de ofertas expuestas. Enlazar a la oferta original.",
  async fetch() {
    type W = { url: string; title: string; description: string; company_name: string; category_name: string; tags: string; location: string; pub_date: string }[];
    const j = await fetchJson<W>("https://www.workingnomads.com/api/exposed_jobs/");
    return dedupeById(
      j.map((x) =>
        base({ sourceId: "workingnomads", externalId: x.url, title: x.title, company: x.company_name || null, url: x.url, sourceRemote: true, remoteRegion: x.location || null, description: stripHtml(x.description), publishedAt: isoOrNull(x.pub_date), tags: [x.category_name, ...(x.tags ?? "").split(",")].map((t) => t.trim()).filter(Boolean) }),
      ),
    );
  },
};

/* ───────────────────────── Castings / figuración ───────────────────────── */

const castings: SourceAdapter = {
  id: "castings",
  name: "Castings y figuración (noticias)",
  kind: "api",
  env: [],
  scope: "Convocatorias de figuración publicadas en medios de toda España",
  terms: "Google News RSS (público). Son noticias: el enlace lleva al artículo y desde ahí a la inscripción. Verifica siempre la convocatoria y desconfía de las que cobran por inscribirse.",
  async fetch() {
    const queries = [
      '("busca figurantes" OR "buscan figurantes" OR "casting de figuración" OR "buscan extras" OR "busca extras" OR "se buscan figurantes") when:30d',
      '(figurantes OR figuración OR casting) (Valencia OR Alicante OR Castellón OR Xàtiva OR Gandia OR Elche OR Benidorm) (rodaje OR serie OR película) when:30d',
    ];
    const out: RawOffer[] = [];
    for (const q of queries) {
      const items = await fetchFeed(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=es&gl=ES&ceid=ES:es`).catch(() => []);
      for (const it of items) {
        if (!/figurant|figuraci|extras|casting|cásting/i.test(it.title)) continue;
        if (/acoso|denuncia|tocando|agresi|muere|fallece/i.test(it.title)) continue; // noticias sobre figurantes, no convocatorias
        const medio = it.title.match(/ - ([^-]+)$/)?.[1]?.trim() ?? null;
        out.push(base({ sourceId: "castings", externalId: it.id || it.link, title: it.title.replace(/ - [^-]+$/, ""), company: medio, url: it.link, country: "España", description: it.description, publishedAt: it.date, jobType: "figuración / casting", tags: ["casting"] }));
      }
    }
    return dedupeById(out);
  },
};

/** Búsquedas [qué, dónde] para fuentes locales: técnicas en cada localidad, no técnicas (si se activan) y remotas en España. */
function localSearches(prefs: Preferences, max = 45): [string, string][] {
  const places = prefs.localPlaces.length ? prefs.localPlaces : ["Valencia"];
  const tech = [...new Set([...QUERIES_ES, ...prefs.searchTerms])];
  const out: [string, string][] = [];
  for (const q of tech) out.push([q, places[0]]);
  for (const p of places.slice(1)) for (const q of ["desarrollador web", "programador", "wordpress", "técnico informático", ...prefs.searchTerms]) out.push([q, p]);
  if (prefs.includeNonTech) for (const p of places) for (const q of prefs.nonTechTerms) out.push([q, p]);
  if (prefs.castingProfile.enabled) for (const q of ["figurante", "figuración", "casting extras"]) out.push([q, ""]);
  for (const q of ["desarrollador web teletrabajo", "wordpress teletrabajo", "freelance wordpress", "soporte técnico remoto"]) out.push([q, ""]);
  return [...new Map(out.map((x) => [x.join("|").toLowerCase(), x])).values()].slice(0, max);
}

/** Feeds RSS/Atom públicos que añade el usuario (portales o páginas de empleo de empresas que publican feed). */
const rss: SourceAdapter = {
  id: "rss",
  name: "Feeds RSS personalizados",
  kind: "api",
  env: [],
  scope: "Lo que tú añadas (feeds públicos)",
  terms: "Solo feeds RSS/Atom públicos publicados por el propio sitio. No se rastrean páginas web.",
  async fetch(prefs) {
    const out: RawOffer[] = [];
    for (const f of prefs.customFeeds.filter((x) => x.enabled)) {
      const items = await fetchFeed(f.url).catch(() => []);
      for (const it of items) out.push(base({ sourceId: "rss", externalId: `${f.id}:${it.id}`, title: it.title, url: it.link, description: it.description, publishedAt: it.date, company: f.name, tags: [f.name] }));
    }
    return dedupeById(out);
  },
};

export interface FeedItem { id: string; title: string; link: string; description: string; date: string | null }

/** Lector mínimo de RSS 2.0 / Atom sin dependencias. */
export async function fetchFeed(url: string): Promise<FeedItem[]> {
  const res = await fetch(url, { headers: { "User-Agent": "JobRadar360/1.0 (uso personal)", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = (await res.text()).slice(0, 3_000_000);
  const tag = (block: string, name: string) => {
    const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
    return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "").trim() : "";
  };
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  if (!blocks.length && !/<(rss|feed)[\s>]/i.test(xml)) throw new Error("No es un feed RSS/Atom");
  return blocks.slice(0, 200).map((b) => {
    const atomLink = b.match(/<link[^>]*href="([^"]+)"/i)?.[1];
    const link = (tag(b, "link") || atomLink || "").replace(/&amp;/g, "&");
    // Muchos feeds envían el HTML escapado (&lt;p&gt;…): se decodifica antes de limpiar etiquetas.
    const decode = (x: string) => x.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
    const title = stripHtml(decode(tag(b, "title")));
    return { id: tag(b, "guid") || tag(b, "id") || link, title, link, description: stripHtml(decode(tag(b, "description") || tag(b, "summary") || tag(b, "content"))), date: isoOrNull(tag(b, "pubDate") || tag(b, "updated") || tag(b, "published")) };
  }).filter((x) => x.title && /^https?:\/\//.test(x.link));
}

export const SOURCES: SourceAdapter[] = [adzuna, infojobs, jooble, remotive, jobicy, himalayas, remoteok, arbeitnow, weworkremotely, workingnomads, castings, rss];

export function isConfigured(s: SourceAdapter): boolean {
  return s.env.every((k) => !!process.env[k]);
}


export { QUERIES_EN };
export { MANUAL_SOURCES } from "./manual";
