export const UA = "JobRadar360/1.0 (+personal job search dashboard)";

/** fetch con timeout y reintentos exponenciales (respeta 429 con Retry-After). */
export async function fetchJson<T>(url: string, init: RequestInit = {}, opts: { retries?: number; timeoutMs?: number } = {}): Promise<T> {
  const retries = opts.retries ?? 2;
  const timeoutMs = opts.timeoutMs ?? 20000;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal, headers: { "User-Agent": UA, Accept: "application/json", ...(init.headers ?? {}) } });
      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get("retry-after"));
        throw Object.assign(new Error(`HTTP ${res.status}`), { retryAfter: Number.isFinite(ra) ? ra * 1000 : null });
      }
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} ${res.statusText}`), { fatal: true });
      return (await res.json()) as T;
    } catch (e) {
      lastErr = e;
      if ((e as { fatal?: boolean }).fatal || attempt === retries) break;
      const wait = (e as { retryAfter?: number | null }).retryAfter ?? 1000 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, Math.min(wait, 8000)));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", eacute: "é", aacute: "á", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü", agrave: "à", egrave: "è", ccedil: "ç", iexcl: "¡", iquest: "¿" };

/** Decodifica entidades HTML en una sola pasada (así "&amp;lt;" queda como "&lt;", no como "<"). */
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => NAMED[n.toLowerCase()] ?? m);
}

export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return decodeEntities(html
    .replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export function isoOrNull(v: string | number | null | undefined): string | null {
  if (v == null || v === "") return null;
  const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Palabras clave de búsqueda derivadas del perfil (cubren las categorías 1-5). */
export const QUERIES_ES = [
  "desarrollador web",
  "programador php",
  "wordpress",
  "prestashop",
  "odoo",
  "full stack",
  "react",
  "laravel",
  "técnico informático",
  "soporte técnico",
  "erp",
  "seo",
  "ecommerce",
  "tester qa",
];

export const QUERIES_EN = ["web developer", "wordpress", "php", "full stack", "react", "odoo", "technical support", "junior developer", "shopify", "laravel"];
