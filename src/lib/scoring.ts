import {
  NON_TECH_LOCAL,
  TECH_TITLE,
  detectCategory,
  detectExperience,
  detectLanguages,
  detectModality,
  detectTrack,
  extractSchedule,
  extractTechs,
  remoteEligibleFromSpain,
  requiresForeignLanguage,
  scheduleFit,
} from "./classify";
import { isCasting, scoreCasting } from "./casting";
import { expiryFor, isExpired } from "./expiry";
import { locatePlace, norm, roadDistanceFromHome } from "./geo";
import { AVAILABILITY, SKILLS, devExperienceYears } from "./profile";
import { estimateNetMonthly, toAnnualEur, toHourlyEur } from "./salary";
import type { NormalizedOffer, Preferences, RawOffer, ScoreBreakdown } from "./types";

const LEVEL_WEIGHT = { profesional: 1, medio: 0.65, exposicion: 0.25 } as const;

export function labelFor(total: number): string {
  if (total >= 90) return "Excelente";
  if (total >= 80) return "Muy buena";
  if (total >= 70) return "Buena";
  if (total >= 60) return "Secundaria";
  return "Baja prioridad";
}

export function fingerprint(o: Pick<RawOffer, "title" | "company" | "city">): string {
  const clean = (s: string | null) =>
    norm(s ?? "")
      .replace(/\(.*?\)|\b(m\/f\/d|f\/m\/d|h\/m|m\/f|w\/m\/d)\b/g, "")
      .replace(/\b(s\.?l\.?u?|s\.?a\.?|gmbh|ltd|inc|llc)\b/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  return [clean(o.title), clean(o.company), clean(o.city)].join("|");
}

/** Normaliza + puntúa. Devuelve null y motivo si la oferta es incompatible por regla dura. */
export function normalizeAndScore(o: RawOffer, prefs: Preferences): { offer: NormalizedOffer | null; rejected?: string } {
  if (isExpired(expiryFor(o))) return { offer: null, rejected: "Caducada (fecha límite pasada)" };
  const text = `${o.title} ${o.description} ${o.tags.join(" ")}`;
  const casting = isCasting(o);
  if (casting && !prefs.castingProfile.enabled) return { offer: null, rejected: "Castings desactivados" };
  const detected = detectModality(o);
  const { hybridDaysOnsite, remotePct } = detected;
  // Un casting es siempre presencial y cuenta como ingreso complementario.
  const modality = casting ? "presencial" : detected.modality;
  const track = casting ? "complementario" : detectTrack(o);
  const technologies = casting ? [] : extractTechs(text);
  const category = casting ? "casting" : detectCategory(o, technologies, track);
  const { years, seniority } = detectExperience(o);
  const languages = detectLanguages(o);
  const foreign = requiresForeignLanguage(o);
  if (foreign) return { offer: null, rejected: `Exige ${foreign}` };

  // Ubicación / distancia
  let { city, province, lat, lon } = o;
  if (lat == null || lon == null) {
    // En noticias de castings la localidad suele venir en el titular.
    const p = locatePlace([o.city, o.province].filter(Boolean).join(", ")) ?? (casting ? locatePlace(o.title) : null);
    if (p) {
      lat = p.lat;
      lon = p.lon;
      province = province ?? p.province;
      city = city ?? p.city;
    }
  }
  const distanceKm = lat != null && lon != null && (o.country == null || /espa|spain|^es$/i.test(o.country)) ? roadDistanceFromHome(lat, lon) : null;

  if (modality === "remoto") {
    const eligible = remoteEligibleFromSpain(o, prefs.remoteRegions);
    if (eligible === false) return { offer: null, rejected: `Remoto fuera de tus regiones (${o.remoteRegion})` };
  }
  // Bolsas de empleo remoto que en realidad publican un híbrido/presencial sin ubicación en España.
  if (modality !== "remoto" && o.sourceRemote === true && distanceKm == null) {
    return { offer: null, rejected: "Híbrido/presencial fuera de la zona" };
  }
  if (!casting && (modality === "presencial" || modality === "hibrido") && distanceKm != null && distanceKm > 150) {
    return { offer: null, rejected: `Presencial/híbrido a ${distanceKm} km` };
  }
  if ((modality === "presencial" || modality === "hibrido") && o.country && !/espa|spain|^es$/i.test(o.country)) {
    return { offer: null, rejected: `Presencial fuera de España (${o.country})` };
  }

  // Salario
  const salaryAnnualMin = toAnnualEur(o.salaryMin, o.salaryPeriod, o.salaryCurrency);
  const salaryAnnualMax = toAnnualEur(o.salaryMax ?? o.salaryMin, o.salaryPeriod, o.salaryCurrency);
  const mid = salaryAnnualMin && salaryAnnualMax ? (salaryAnnualMin + salaryAnnualMax) / 2 : salaryAnnualMin ?? salaryAnnualMax;
  const reasons: ScoreBreakdown["reasons"] = [];

  // ── Técnica (35)
  let tech: number;
  const titleTechs = extractTechs(o.title);
  const localNonTech = category === "otros" && NON_TECH_LOCAL.test(norm(o.title));
  if (localNonTech) {
    // Hostelería, comercio, administración…: no se evalúa el perfil técnico; puntuación neutra y tope 59 más abajo.
    tech = 18;
    reasons.push({ area: "Técnica", text: "Empleo no técnico (hostelería/comercio/administración): no requiere tu perfil de desarrollo; puntuación neutra." });
  } else if (technologies.length === 0) {
    tech = category === "otros" ? 4 : 16;
    reasons.push({ area: "Técnica", text: "No se detectan tecnologías concretas: puntuación neutra, revisar descripción." });
  } else {
    const weights: number[] = technologies.map((t) => (SKILLS[t] ? LEVEL_WEIGHT[SKILLS[t]] : 0));
    const coverage = weights.reduce((a, b) => a + b, 0) / technologies.length;
    tech = 35 * coverage * (category === "otros" ? 0.3 : 1);
    if (category === "otros") reasons.push({ area: "Técnica", text: "Puesto no técnico: no aprovecha tu perfil de desarrollo (categoría secundaria)." });
    const missingTitle = titleTechs.filter((t) => !SKILLS[t]);
    const weakTitle = titleTechs.filter((t) => SKILLS[t] === "exposicion");
    if (missingTitle.length) {
      tech -= 8 * missingTitle.length;
      reasons.push({ area: "Técnica", text: `Requisito central que no dominas: ${missingTitle.join(", ")} (aparece en el puesto).` });
    }
    if (weakTitle.length) {
      tech -= 4 * weakTitle.length;
      reasons.push({ area: "Técnica", text: `Tecnología del puesto solo con exposición formativa: ${weakTitle.join(", ")}.` });
    }
    const strong = technologies.filter((t) => SKILLS[t] === "profesional");
    const prio = technologies.filter((t) => prefs.priorityTechs.includes(t));
    if (prio.length) tech += Math.min(5, prio.length * 2);
    reasons.push({
      area: "Técnica",
      text: `Coinciden ${technologies.filter((t) => SKILLS[t]).length}/${technologies.length} tecnologías${strong.length ? ` (experiencia profesional: ${strong.join(", ")})` : ""}.`,
    });
    const missing = technologies.filter((t) => !SKILLS[t]);
    if (missing.length && !missingTitle.length) reasons.push({ area: "Técnica", text: `Mencionadas y no dominadas: ${missing.join(", ")}.` });
  }
  // Si el título no es técnico, las tecnologías de la descripción suelen ser las de la empresa, no las del puesto.
  if (!localNonTech && technologies.length && !TECH_TITLE.test(norm(o.title)) && tech > 15) {
    tech = 15;
    reasons.push({ area: "Técnica", text: "El título no indica un puesto técnico: las tecnologías citadas pueden ser de la empresa, no del puesto (máx. 15/35)." });
  }
  tech = Math.max(0, Math.min(35, tech));

  // ── Experiencia (20)
  const mine = devExperienceYears();
  let experience: number;
  if (seniority === "lead") experience = 0;
  else if (seniority === "senior") experience = 4;
  else if (years != null) experience = years <= mine + 0.5 ? 20 : years <= mine + 1.5 ? 13 : years <= mine + 3 ? 6 : 2;
  else if (seniority === "junior") experience = 20;
  else if (seniority === "mid") experience = 13;
  else experience = 14;
  reasons.push({
    area: "Experiencia",
    text:
      seniority === "lead" || seniority === "senior"
        ? `Puesto ${seniority}: tu experiencia como desarrollador es de ~${mine} años.`
        : years != null
          ? `Pide ${years} años; tienes ~${mine}.`
          : `Experiencia no especificada${seniority ? ` (nivel ${seniority})` : ""}; tienes ~${mine} años.`,
  });

  // ── Economía (20) — objetivo A y B no se mezclan
  let economic: number;
  if (track === "principal") {
    if (mid == null) {
      economic = 8;
      reasons.push({ area: "Economía", text: "Salario no publicado." });
    } else {
      const target = prefs.minSalaryAnnual;
      economic = mid >= target * 1.25 ? 20 : mid >= target * 1.1 ? 17 : mid >= target ? 14 : mid >= target * 0.85 ? 8 : 3;
      reasons.push({
        area: "Economía",
        text: `${o.salaryIsEstimate ? "Salario ESTIMADO por la fuente" : "Salario publicado"} ≈ ${Math.round(mid).toLocaleString("es-ES")} €/año vs objetivo ${target.toLocaleString("es-ES")} €.`,
      });
    }
  } else {
    const hourly = toHourlyEur(o.salaryMax ?? o.salaryMin, o.salaryPeriod, o.salaryCurrency);
    if (hourly == null) {
      economic = 8;
      reasons.push({ area: "Economía", text: "Tarifa no publicada: no se puede estimar el ingreso extra." });
    } else {
      const monthly = hourly * AVAILABILITY.realisticExtraHoursMonth;
      economic = monthly >= prefs.minMonthlyExtra * 1.3 ? 20 : monthly >= prefs.minMonthlyExtra ? 15 : monthly >= prefs.minMonthlyExtra * 0.6 ? 8 : 3;
      reasons.push({
        area: "Economía",
        text: `≈ ${hourly.toFixed(0)} €/h × ${AVAILABILITY.realisticExtraHoursMonth} h/mes ≈ ${Math.round(monthly)} €/mes brutos (objetivo ${prefs.minMonthlyExtra} €).`,
      });
    }
  }

  // ── Horario (15)
  const sf = scheduleFit(o, track, modality);
  let schedule = sf.fit === "si" ? 15 : sf.fit === "parcial" ? 8 : sf.fit === "desconocido" ? (track === "principal" ? 11 : 6) : 0;
  reasons.push({ area: "Horario", text: sf.reason });

  // ── Ubicación (10)
  let geo: number;
  if (modality === "remoto") {
    const elig = remoteEligibleFromSpain(o, prefs.remoteRegions);
    geo = elig === true ? 10 : 7;
    reasons.push({ area: "Ubicación", text: elig ? `Remoto desde España (${o.remoteRegion ?? "sin restricción"}).` : "Remoto; restricción geográfica no verificada." });
  } else if (distanceKm == null) {
    geo = 3;
    reasons.push({ area: "Ubicación", text: "Ubicación no verificada." });
  } else {
    const max = prefs.maxDistanceKm;
    if (modality === "hibrido") geo = distanceKm <= max ? 10 : distanceKm <= 80 ? 7 : distanceKm <= 130 ? 4 : 1;
    else geo = distanceKm <= 25 ? 10 : distanceKm <= max ? 8 : distanceKm <= 80 ? 5 : distanceKm <= 130 ? 2 : 0;
    reasons.push({ area: "Ubicación", text: `${modality === "hibrido" ? "Híbrido" : "Presencial"} a ~${distanceKm} km de Xàtiva (estimado por carretera).` });
  }

  let total = Math.round(tech + experience + economic + schedule + geo);
  // Requisitos imprescindibles no cumplidos: el nivel exigido limita la nota máxima.
  if (seniority === "senior" && total > 64) {
    total = 64;
    reasons.push({ area: "Global", text: "Tope 64: el puesto es senior y ese nivel es un requisito, no un deseable." });
  }
  if (seniority === "lead" && total > 50) {
    total = 50;
    reasons.push({ area: "Global", text: "Tope 50: puesto de liderazgo/arquitectura." });
  }
  if (category === "otros" && total > 59) {
    total = 59;
    reasons.push({ area: "Global", text: "Tope 59: puesto fuera de tu especialidad técnica (categoría 6, no prioritaria)." });
  }
  if (localNonTech && sf.fit === "no") {
    reasons.push({ area: "Horario", text: "Atención: el horario choca con tu jornada o tus fines de semana de reparto." });
  }
  if (casting) {
    const cs = scoreCasting(o, prefs.castingProfile, distanceKm);
    if (cs.rejected) return { offer: null, rejected: cs.rejected };
    ({ tech, experience, economic, schedule, geo, total } = cs.score!);
    reasons.splice(0, reasons.length, ...cs.score!.reasons);
  }
  const score: ScoreBreakdown = {
    tech: Math.round(tech),
    experience,
    economic,
    schedule,
    geo,
    total,
    label: labelFor(total),
    reasons,
  };

  const monthly = (v: number | null) => (v == null ? null : Math.round(v / 12));
  const offer: NormalizedOffer = {
    ...o,
    city,
    province,
    lat,
    lon,
    fingerprint: fingerprint({ title: o.title, company: o.company, city }),
    modality,
    hybridDaysOnsite,
    remotePct,
    track,
    category,
    technologies,
    experienceYears: years,
    seniority,
    languages,
    schedule: extractSchedule(o),
    scheduleFit: sf.fit,
    distanceKm,
    salaryAnnualMin,
    salaryAnnualMax,
    salaryMonthlyMin: monthly(salaryAnnualMin),
    salaryMonthlyMax: monthly(salaryAnnualMax),
    netMonthlyEstimate: o.salaryIsEstimate ? null : estimateNetMonthly(mid ?? null, track, o.country),
    score,
  };
  return { offer };
}
