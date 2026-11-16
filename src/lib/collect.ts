import { NON_TECH_LOCAL, exclusionReason } from "./classify";
import { norm } from "./geo";
import { normalizeAndScore } from "./scoring";
import { SOURCES, isConfigured } from "./sources";
import type { NormalizedOffer, Preferences } from "./types";

export interface SourceLog {
  sourceId: string;
  status: "ok" | "error" | "skipped";
  fetched: number;
  kept: number;
  ms: number;
  error?: string;
}

export interface CollectResult {
  offers: NormalizedOffer[];
  sourceLogs: SourceLog[];
  rejected: Record<string, number>;
}

/** Descarga de todas las fuentes activas + normalización + filtros duros + deduplicación entre fuentes. */
export async function collect(prefs: Preferences): Promise<CollectResult> {
  const enabled = SOURCES.filter((s) => (s.id === "rss" ? prefs.customFeeds.some((f) => f.enabled) : prefs.sourcesEnabled.includes(s.id)));
  const rejected: Record<string, number> = {};
  const bump = (r: string) => {
    const key = r.replace(/\(.*\)/, "").replace(/\d+ km/, "N km").trim();
    rejected[key] = (rejected[key] ?? 0) + 1;
  };
  const byFp = new Map<string, NormalizedOffer>();

  const results = await Promise.all(
    enabled.map(async (s): Promise<SourceLog & { offers: NormalizedOffer[] }> => {
      if (!isConfigured(s)) return { sourceId: s.id, status: "skipped", fetched: 0, kept: 0, ms: 0, error: `Falta configurar ${s.env.join(", ")}`, offers: [] };
      const t0 = Date.now();
      try {
        const raw = await s.fetch(prefs);
        const kept: NormalizedOffer[] = [];
        for (const r of raw) {
          if (!r.url || !r.title) {
            bump("Sin URL o título");
            continue;
          }
          const ex = exclusionReason(r, prefs);
          if (ex) {
            bump(ex);
            continue;
          }
          const { offer, rejected: why } = normalizeAndScore(r, prefs);
          if (!offer) {
            bump(why!);
            continue;
          }
          if (offer.modality !== "no_verificado" && !prefs.modalities.includes(offer.modality)) {
            bump(`Modalidad desactivada (${offer.modality})`);
            continue;
          }
          if (offer.category !== "casting" && !prefs.categories.includes(offer.category)) {
            bump(`Categoría desactivada (${offer.category})`);
            continue;
          }
          // Empleos no técnicos de cercanía: se guardan si los has activado aunque puntúen bajo (tope 59 y horario marcado).
          const localNonTech = offer.category === "otros" && NON_TECH_LOCAL.test(norm(offer.title));
          if (localNonTech && !prefs.includeNonTech) {
            bump("No técnico desactivado");
            continue;
          }
          if (offer.score.total < prefs.minScoreToStore && !(localNonTech && offer.score.total >= 30)) {
            bump(`Compatibilidad < ${prefs.minScoreToStore}`);
            continue;
          }
          kept.push(offer);
        }
        return { sourceId: s.id, status: "ok", fetched: raw.length, kept: kept.length, ms: Date.now() - t0, offers: kept };
      } catch (e) {
        return { sourceId: s.id, status: "error", fetched: 0, kept: 0, ms: Date.now() - t0, error: (e as Error).message, offers: [] };
      }
    }),
  );

  // Duplicados entre fuentes: misma huella → se queda la versión con más datos (salario real, ubicación).
  const richness = (o: NormalizedOffer) => (o.salaryMin && !o.salaryIsEstimate ? 4 : 0) + (o.distanceKm != null ? 2 : 0) + (o.description.length > 500 ? 1 : 0);
  for (const r of results) {
    for (const o of r.offers) {
      const prev = byFp.get(o.fingerprint);
      if (!prev) byFp.set(o.fingerprint, o);
      else {
        bump("Duplicado entre fuentes");
        if (richness(o) > richness(prev)) byFp.set(o.fingerprint, o);
      }
    }
  }
  return {
    offers: [...byFp.values()].sort((a, b) => b.score.total - a.score.total),
    sourceLogs: results.map(({ offers: _o, ...log }) => log),
    rejected,
  };
}
