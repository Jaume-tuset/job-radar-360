import { norm } from "./geo";
import type { RawOffer } from "./types";

const MONTHS: Record<string, number> = { enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11 };

/** Vida máxima de una oferta desde su publicación (días). Los castings son noticias: caducan antes. */
export const MAX_AGE_DAYS = { job: 30, casting: 14 } as const;

/**
 * Fecha límite de una oferta: la más temprana entre
 *  - la fecha de convocatoria/cierre que aparece en el texto ("el 3 de noviembre", "hasta el 5 de diciembre de 2026"), y
 *  - publicación + vida máxima (30 días en empleo, 14 en castings).
 */
export function expiryFor(o: Pick<RawOffer, "title" | "description" | "publishedAt" | "sourceId">, now = new Date()): string {
  const isCasting = o.sourceId === "castings";
  const base = o.publishedAt ? new Date(o.publishedAt) : now;
  const limit = new Date(base.getTime() + (isCasting ? MAX_AGE_DAYS.casting : MAX_AGE_DAYS.job) * 86400000);

  const text = norm(`${o.title} ${o.description}`);
  const re = /\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?\b/g;
  let explicit: Date | null = null;
  for (const m of text.matchAll(re)) {
    const day = Number(m[1]);
    const month = MONTHS[m[2]];
    let year = m[3] ? Number(m[3]) : now.getFullYear();
    let d = new Date(Date.UTC(year, month, day, 23, 59, 59));
    // Sin año: si la fecha ya pasó hace más de 6 meses, se refiere al año siguiente.
    if (!m[3] && d.getTime() < now.getTime() - 183 * 86400000) d = new Date(Date.UTC(year + 1, month, day, 23, 59, 59));
    if (!explicit || d > explicit) explicit = d;
  }
  if (explicit && explicit < limit) return explicit.toISOString();
  return limit.toISOString();
}

export function isExpired(expiresAt: string, now = new Date()): boolean {
  return new Date(expiresAt).getTime() < now.getTime();
}
