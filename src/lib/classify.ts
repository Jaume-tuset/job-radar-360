import { norm } from "./geo";
import type { Category, Modality, Preferences, RawOffer, ScheduleFit, Track } from "./types";

/** Diccionario de tecnologías → patrones (texto ya normalizado sin acentos y en minúsculas). */
export const TECH_PATTERNS: Record<string, RegExp> = {
  wordpress: /\bwordpress\b|\bwp\b/,
  elementor: /\belementor\b/,
  woocommerce: /\bwoocommerce\b/,
  prestashop: /\bprestashop\b/,
  shopify: /\bshopify\b/,
  magento: /\bmagento\b|adobe commerce/,
  php: /\bphp\b/,
  laravel: /\blaravel\b/,
  symfony: /\bsymfony\b/,
  react: /\breact(\.js|js)?\b/,
  "next.js": /\bnext\.?js\b/,
  "node.js": /\bnode(\.js|js)?\b/,
  javascript: /\bjavascript\b|\bjs\b|ecmascript/,
  typescript: /\btypescript\b|\bts\b/,
  angular: /\bangular\b/,
  vue: /\bvue(\.js|js)?\b/,
  html: /\bhtml5?\b/,
  css: /\bcss3?\b|\bsass\b|\bscss\b|tailwind/,
  mysql: /\bmysql\b|\bmariadb\b/,
  postgresql: /\bpostgres(ql)?\b/,
  sql: /\bsql\b/,
  mongodb: /\bmongo(db)?\b/,
  git: /\bgit\b|github|gitlab/,
  odoo: /\bodoo\b/,
  erp: /\berp\b/,
  sap: /\bsap\b/,
  kotlin: /\bkotlin\b/,
  android: /\bandroid\b/,
  swift: /\bswift\b|\bios\b/,
  java: /\bjava\b(?!script)/,
  "spring boot": /spring ?boot/,
  python: /\bpython\b/,
  django: /\bdjango\b/,
  "c#": /\bc#|\.net\b|\bdotnet\b/,
  go: /\bgolang\b/,
  ruby: /\bruby\b|\brails\b/,
  docker: /\bdocker\b|kubernetes|\bk8s\b/,
  aws: /\baws\b|amazon web services/,
  azure: /\bazure\b/,
  gcp: /\bgcp\b|google cloud/,
  linux: /\blinux\b/,
  "windows server": /windows server|active directory/,
  redes: /\bredes\b|networking|\bcisco\b|\btcp\/ip\b/,
  seo: /\bseo\b|posicionamiento/,
  "google analytics": /google analytics|\bga4\b/,
  "api rest": /\bapi(s)? rest|\brestful\b|\bapis?\b/,
  supabase: /\bsupabase\b/,
  firebase: /\bfirebase\b/,
  excel: /\bexcel\b/,
  "power bi": /power ?bi/,
  hosting: /\bhosting\b|\bcpanel\b|\bplesk\b/,
  testing: /\bqa\b|testing|selenium|cypress|playwright/,
  "soporte remoto": /soporte remoto|helpdesk|help desk|service desk|anydesk/,
};

export function extractTechs(text: string): string[] {
  const t = norm(text);
  return Object.entries(TECH_PATTERNS)
    .filter(([, re]) => re.test(t))
    .map(([k]) => k);
}

/** Modalidad: la regla 7 obliga a no confundir remoto con híbrido → "híbrido" gana si aparece explícitamente. */
export function detectModality(o: RawOffer): { modality: Modality; hybridDaysOnsite: number | null; remotePct: number | null } {
  const t = norm(`${o.title} ${o.jobType ?? ""} ${o.description.slice(0, 4000)} ${o.tags.join(" ")}`);
  const hybrid = /\bhibrid|\bhybrid|teletrabajo parcial|\d (dias|days) (a la semana )?(en (la )?oficina|presencial|on.?site|in.?office)/.test(t);
  const daysMatch = t.match(/(\d)\s*(dias|days)[^.]{0,30}(oficina|presencial|on.?site|office)/);
  const pctMatch = t.match(/(\d{2,3})\s*% ?(de )?(teletrabajo|remot)/);
  const remotePct = pctMatch ? Math.min(100, parseInt(pctMatch[1], 10)) : null;
  if (hybrid && remotePct !== 100) {
    return { modality: "hibrido", hybridDaysOnsite: daysMatch ? parseInt(daysMatch[1], 10) : null, remotePct };
  }
  const remoteText = /100 ?% ?(remot|teletrabajo)|full(y)? remote|\bremote\b|\bremoto\b|teletrabajo|trabajo en remoto|work from home/.test(t);
  if (o.sourceRemote === true || remoteText) return { modality: "remoto", hybridDaysOnsite: null, remotePct: remotePct ?? (o.sourceRemote ? 100 : null) };
  if (/presencial|on.?site|in.?office/.test(t) || o.city) return { modality: "presencial", hybridDaysOnsite: null, remotePct: 0 };
  return { modality: "no_verificado", hybridDaysOnsite: null, remotePct: null };
}

/** ¿El remoto admite candidatos residentes en España? null = no se puede saber. */
const REGION_PATTERNS: Record<string, RegExp> = {
  spain: /spain|espana|\bes\b/,
  europe: /europe|europa|\beu\b|emea|\bcet\b|\bcest\b|\butc\s?\+?[012]\b|\bgmt\b/,
  worldwide: /worldwide|anywhere|global|remote ?- ?any|international/,
};

/** ¿Se puede trabajar en remoto desde España según las regiones aceptadas por el usuario? null = no consta. */
export function remoteEligibleFromSpain(o: RawOffer, regions: string[] = ["spain", "europe", "worldwide"]): boolean | null {
  const head = norm(`${o.title} ${o.description.slice(0, 1500)}`);
  if (/\bu\.?s\.?\s?based|\bus only\b|\busa only\b|\bus residents\b|must (be|reside) (located |based )?in the (us|united states|uk)\b|united states only|canada only|\bw-?2\b/.test(head)) return false;
  const r = norm(o.remoteRegion ?? "");
  if (!r) return null;
  for (const reg of regions) {
    const key = norm(reg);
    const re = REGION_PATTERNS[key];
    if (re ? re.test(r) : key.length >= 3 && r.includes(key)) return true;
  }
  return false;
}

export function detectTrack(o: RawOffer): Track {
  const t = norm(`${o.title} ${o.jobType ?? ""} ${o.contractType ?? ""} ${o.tags.join(" ")}`);
  if (/freelance|autonomo|por horas|part.?time|media jornada|jornada parcial|contract(or)?\b|por proyecto|proyecto puntual|fines? de semana|hourly|temporal por horas|colaborador/.test(t)) {
    return "complementario";
  }
  if (o.salaryPeriod === "hora") return "complementario";
  return "principal";
}

/** Roles no técnicos que comparten palabras con los técnicos ("Business Development", "Account Executive"...). */
export const NON_TECH_ROLE =
  /sales|account (executive|manager)|business development|\bsdr\b|\bbdr\b|copywriter|\bwriter\b|redactor|content creator|accounting|people operations|\bhr\b|developer relations|customer service|customer support|recruit|talent acquisition|nutrition|influencer|affiliate|ai trainer|annotation|transcription|market analyst|customer success manager|marketing manager|product marketing|comercial|teleoperador|call center|compliance analyst|brand protection|\bplanner\b|lawyer|abogad|paralegal|(office|virtual|executive|personal|administrative|admin|marketing|sales) assistant|data entry|bookkeep|\basistente (personal|virtual|de direccion)/;

/** Título que indica un puesto técnico (desarrollo, sistemas, datos, e-commerce técnico). */
export const TECH_TITLE =
  /developer|desarrollador|programad|full.?stack|front.?end|back.?end|\bweb\b|wordpress|php|laravel|react|node|software|\bapps?\b|webmaster|devops|programmer|engineer|ingenier|soporte|support|tecnic|technician|sistemas|sysadmin|\bit\b|informatic|\bqa\b|tester|odoo|\berp\b|\bsap\b|datos|data|seo|e-?commerce|shopify|prestashop|magento/;

/** Empleos no técnicos de cercanía (objetivo B / categoría 6). */
export const NON_TECH_LOCAL = /camarer|cocinero|ayudante de cocina|hosteleri|\bbarra\b|friegaplatos|dependient|reponedor|cajer|recepcionista|auxiliar administrativ|administrativ|atencion al publico|\bmonitor(a|es)?\b|socorrista|limpieza|azafat|promotor|vendedor|teleoperador/;

export function detectCategory(o: RawOffer, techs: string[], track: Track): Category {
  const title = norm(o.title);
  // Las etiquetas de las bolsas remotas son ruidosas ("engineer", "technical", "customer support" en puestos que no lo son):
  // se usan solo si además hay tecnologías reales en la oferta.
  const t = techs.length >= 1 ? norm(`${o.title} ${o.tags.join(" ")}`) : title;
  if (/technical support|soporte tecnico|it support|support engineer|application support|helpdesk|help desk/.test(title)) return "sistemas_soporte";
  if (NON_TECH_ROLE.test(title) || NON_TECH_LOCAL.test(title)) return "otros";
  if (/odoo|\berp\b|\bsap\b|navision|dynamics|consultor funcional|migracion de datos|integracion|automatiza|data analyst|analista de datos|dba|base(s)? de datos/.test(t)) return "erp_datos";
  if (/soporte|support|tecnico informatic|it technician|sistemas|sysadmin|system admin|redes|network|\bqa\b|tester|testing|microinformatic/.test(t)) return "sistemas_soporte";
  if (/e-?commerce|ecommerce|tienda online|\bseo\b|\bsem\b|marketing digital|content manager|community manager|shopify|prestashop|woocommerce/.test(t)) return "ecommerce_marketing";
  const devTitle = /developer|desarrollador|programad|full.?stack|front.?end|back.?end|\bweb\b|wordpress|php|laravel|react|node|software|\bapps?\b|webmaster|devops|programmer/.test(title);
  // "Engineer/Ingeniero" a secas (Compliance Engineer, ingeniero civil…) solo cuenta con tecnologías reales.
  const genericEng = /engineer|ingenier/.test(title) && techs.length >= 2;
  if (devTitle || genericEng || techs.length >= 3) return track === "complementario" ? "complementario_digital" : "desarrollo";
  return "otros";
}

export function detectExperience(o: RawOffer): { years: number | null; seniority: "junior" | "mid" | "senior" | "lead" | null } {
  const title = norm(o.title);
  const t = norm(`${o.title} ${o.description.slice(0, 6000)}`);
  let seniority: "junior" | "mid" | "senior" | "lead" | null = null;
  if (/\b(lead|principal|staff|head of|director|architect|arquitecto|cto|manager)\b/.test(title)) seniority = "lead";
  else if (/\b(senior|sr\.?|semi.?senior)\b/.test(title)) seniority = /semi.?senior/.test(title) ? "mid" : "senior";
  else if (/\b(junior|jr\.?|trainee|becari|practicas|intern|entry.?level|graduate|early career)\b/.test(title)) seniority = "junior";
  else if (/\b(mid|middle|medior)\b/.test(title)) seniority = "mid";

  let years: number | null = null;
  const m =
    t.match(/(\d{1,2})\s*\+?\s*(?:-\s*\d+\s*)?(?:anos|años|years|yrs)(?:\s*(?:de|of))?\s*(?:experiencia|experience|exp\b)/) ||
    t.match(/(?:experiencia|experience)[^.]{0,40}?(?:minima|minimum|min\.?|de al menos|at least|de)?\s*(\d{1,2})\s*\+?\s*(?:anos|años|years)/);
  if (m) {
    const y = parseInt(m[1], 10);
    if (y > 0 && y < 20) years = y;
  }
  if (!years && /sin experiencia|no se requiere experiencia|no experience required/.test(t)) years = 0;
  return { years, seniority };
}

/** Idiomas exigidos detectados. Alemán/neerlandés/francés/etc. exigidos = incompatibilidad. */
export function detectLanguages(o: RawOffer): string[] {
  const t = norm(`${o.title} ${o.description.slice(0, 6000)} ${o.tags.join(" ")}`);
  const langs = new Set<string>();
  if (/\benglish\b|\bingles\b/.test(t)) langs.add("inglés");
  if (/\bgerman\b|\bdeutsch|\baleman\b|\bdeutschkenntnisse/.test(t)) langs.add("alemán");
  if (/\bfrench\b|\bfrances\b|\bfrancais/.test(t)) langs.add("francés");
  if (/\bdutch\b|\bneerlandes\b|nederlands/.test(t)) langs.add("neerlandés");
  if (/\bitalian\b|\bitaliano\b/.test(t)) langs.add("italiano");
  if (/\bportuguese\b|\bportugues\b/.test(t)) langs.add("portugués");
  if (/\bspanish\b|\bespanol\b|castellano/.test(t)) langs.add("español");
  if (/\bvalenciano\b|\bcatalan\b/.test(t)) langs.add("valenciano/catalán");
  return [...langs];
}

/** ¿Algún idioma aparece como requisito fuerte que no domino? */
export function requiresForeignLanguage(o: RawOffer): string | null {
  const t = norm(`${o.title} ${o.description.slice(0, 6000)}`);
  const strong = [
    ["alemán", /(fluent|native|fließend|sehr gute|verhandlungssicher|c1|b2)[^.]{0,30}(german|deutsch)|(german|deutsch)[^.]{0,30}(fluent|native|fließend|c1|b2|required|erforderlich|muss)|deutschkenntnisse/],
    ["francés", /(fluent|native)[^.]{0,20}french|french[^.]{0,25}(fluent|native|required|mandatory)/],
    ["neerlandés", /(fluent|native)[^.]{0,20}dutch|dutch[^.]{0,25}(fluent|native|required|mandatory)/],
    ["italiano", /(fluent|native)[^.]{0,20}italian|italian[^.]{0,25}(fluent|native|required|mandatory)/],
    ["portugués", /(fluent|native)[^.]{0,20}portuguese|portuguese[^.]{0,25}(fluent|native|required|mandatory)/],
  ] as const;
  for (const [lang, re] of strong) if (re.test(t)) return lang;
  const title = norm(o.title);
  const tl = title.match(/\b(german|deutsch|swiss|french|dutch|italian|portuguese|polish|nordic|swedish|danish|norwegian|finnish|japanese|chinese|korean|arabic|hebrew|turkish|greek|czech|hungarian|romanian)\b/);
  if (tl) return tl[1];
  // Texto íntegro en alemán (Arbeitnow): indicador fuerte de que se exige alemán.
  if (/\b(und|wir|sie|ihre|mit|fur|für)\b.*\b(und|wir|sie|ihre)\b/.test(t) && (t.match(/\b(und|wir|sie|der|die|das)\b/g)?.length ?? 0) > 15) return "alemán";
  return null;
}

export function extractSchedule(o: RawOffer): string | null {
  const t = o.description;
  const m = t.match(/(horario|schedule|working hours|jornada)[^.\n]{0,120}/i);
  return m ? m[0].trim().slice(0, 140) : null;
}

/**
 * Compatibilidad horaria real.
 * - principal: sustituye el empleo de 07-15 → lo que choca es trabajar fines de semana (reparto) o turnos rotativos.
 * - complementario: solo cabe en tardes laborables (jueves desde 18:30), nunca mañanas ni fines de semana.
 */
export function scheduleFit(o: RawOffer, track: Track, modality: Modality): { fit: ScheduleFit; reason: string } {
  const t = norm(`${o.title} ${o.jobType ?? ""} ${o.description.slice(0, 6000)}`);
  const weekends = /fines? de semana|sabados|domingos|weekend|saturday|sunday/.test(t) && !/(lunes a viernes|monday to friday|no weekends)/.test(t);
  const shifts = /turnos? rotativ|rotating shift|turno de noche|night shift|24\/7|guardias|on.?call/.test(t);
  if (track === "principal") {
    if (weekends) return { fit: "no", reason: "Incluye fines de semana: choca con el reparto de sábado y domingo (11-20 h)." };
    if (shifts) return { fit: "parcial", reason: "Turnos rotativos/guardias: revisar si caen en fin de semana." };
    if (/lunes a viernes|monday to friday|jornada intensiva|horario flexible|flexible hours/.test(t))
      return { fit: "si", reason: "Horario de lunes a viernes o flexible: compatible con mantener el reparto de fin de semana." };
    return { fit: "desconocido", reason: "Horario no publicado. Sin indicios de fines de semana." };
  }
  // complementario
  if (weekends) return { fit: "no", reason: "Pide fines de semana: ocupados por el reparto." };
  if (/manana|morning|9:00|09:00|8:00|08:00|10:00/.test(t) && !/flexib|asincron|async/.test(t))
    return { fit: "no", reason: "Horario de mañana: coincide con el empleo principal (07-15 h)." };
  if (/flexib|asincron|async|a tu ritmo|own hours|por proyecto|freelance|autonomo/.test(t) || modality === "remoto")
    return { fit: "si", reason: "Remoto/flexible: encaja en tardes laborables (jueves desde 18:30)." };
  if (/tarde|afternoon|evening|16:00|17:00|18:00/.test(t)) return { fit: "parcial", reason: "Turno de tarde: comprobar que no empieza antes de 15:30 ni los jueves antes de 18:30." };
  return { fit: "desconocido", reason: "Horario no publicado: hay que confirmar que es de tarde o flexible." };
}

const LOGISTICS = /almacen|logistic|reparto|repartidor|mozo|carretiller|picking|conductor|chofer|transportista|warehouse|delivery driver|forklift/;

/** Exclusiones duras (no se guardan). Devuelve el motivo o null. */
export function exclusionReason(o: RawOffer, prefs: Preferences): string | null {
  const t = norm(`${o.title} ${o.company ?? ""} ${o.description.slice(0, 3000)}`);
  const title = norm(o.title);
  if (/carretiller|forklift/.test(t)) return "Exige carnet de carretillero";
  if (LOGISTICS.test(title)) return "Logística/almacén/reparto (no prioritario)";
  const company = norm(o.company ?? "");
  for (const c of prefs.excludedCompanies) if (c && company.includes(norm(c))) return `Empresa excluida (${c})`;
  for (const k of prefs.excludedKeywords) if (k && t.includes(norm(k))) return `Palabra excluida (${k})`;
  // Competencia directa de Metálicas Julio García: fabricantes de señalización.
  if (/senaliza|senaletica|signage|sinalizacao/.test(company)) return "Posible competidor directo (señalización)";
  return null;
}
