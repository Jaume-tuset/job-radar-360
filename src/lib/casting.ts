import { norm } from "./geo";
import type { CastingProfile, RawOffer, ScoreBreakdown } from "./types";

/** Convocatorias de figuración / casting audiovisual. */
export const CASTING_RE = /figurant|figuracion|\bextras?\b.*(rodaje|serie|pelicula|film|anuncio|spot)|(rodaje|serie|pelicula|anuncio).*\bextras?\b|casting|cásting|audicion/;

export function isCasting(o: RawOffer): boolean {
  return o.sourceId === "castings" || CASTING_RE.test(norm(o.title));
}

/** Rango de edad pedido ("entre 18 y 30", "de 25 a 35 años", "18-40"). null si no consta o es muy amplio. */
function ageRange(t: string): [number, number] | null {
  const m = t.match(/(?:entre|de)\s+(\d{2})\s+(?:y|a|-)\s+(\d{2,3})\s+anos|(\d{2})\s*(?:-|a)\s*(\d{2})\s+anos|(\d{2})\s*-\s*(\d{2})\b/);
  if (!m) {
    const min = t.match(/mayores de (\d{2})|a partir de (\d{2}) anos/);
    return min ? [Number(min[1] ?? min[2]), 120] : null;
  }
  const a = Number(m[1] ?? m[3] ?? m[5]);
  const b = Number(m[2] ?? m[4] ?? m[6]);
  return a >= 14 && b > a ? [a, b] : null;
}

/**
 * Puntuación específica de castings (0-100, mismas 5 áreas con otro significado):
 *  Perfil 35 (edad/sexo/origen pedidos) · Experiencia 20 · Pago 20 · Horario 15 · Ubicación 10.
 * Devuelve `rejected` si el casting excluye claramente tu perfil o no paga.
 */
export function scoreCasting(o: RawOffer, profile: CastingProfile, distanceKm: number | null): { rejected?: string; score?: Omit<ScoreBreakdown, "label"> } {
  const t = norm(`${o.title} ${o.description}`);
  const reasons: ScoreBreakdown["reasons"] = [];

  // ── Perfil (35)
  let tech = 22;
  const range = ageRange(t);
  if (range) {
    if (profile.age < range[0] || profile.age > range[1]) return { rejected: `Casting para ${range[0]}-${range[1]} años` };
    tech += 8;
    reasons.push({ area: "Perfil", text: `Pide ${range[0]}-${range[1] >= 99 ? "sin límite" : range[1]} años: encajas (${profile.age}).` });
  } else reasons.push({ area: "Perfil", text: "Edad no especificada." });

  const wantsMen = /\b(hombres?|chicos?|varones?|actores|azafatos|figurantes masculinos)\b/.test(t);
  const wantsWomen = /\b(mujeres?|chicas?|actrices|azafatas)\b/.test(t);
  if (profile.gender === "hombre" && wantsWomen && !wantsMen && !/hombres y mujeres|ambos sexos|todas las edades/.test(t)) return { rejected: "Casting solo para mujeres" };
  if (profile.gender === "mujer" && wantsMen && !wantsWomen) return { rejected: "Casting solo para hombres" };
  if ((profile.gender === "hombre" && wantsMen) || (profile.gender === "mujer" && wantsWomen)) {
    tech += 5;
    reasons.push({ area: "Perfil", text: `Busca ${profile.gender === "hombre" ? "hombres" : "mujeres"}.` });
  }
  // Perfiles de otra nacionalidad u origen pedidos expresamente → no encaja con un perfil español.
  if (profile.spanish && /(subsaharian|asiatic|nordic|escandinav|anglosajon|latinoamerican|arabe|magrebi|africanos|centroeuropeos|nativos? (ingles|aleman|frances)|acento (argentino|mexicano|ingles))/.test(t) && !/espanol|todos los perfiles|cualquier perfil/.test(t)) {
    return { rejected: "Busca un perfil de otro origen" };
  }
  if (/residentes? en (galicia|asturias|cantabria|pais vasco|navarra|cataluna|canarias|baleares|andalucia)/.test(t)) {
    tech -= 10;
    reasons.push({ area: "Perfil", text: "Exige residir en otra comunidad." });
  }
  tech = Math.max(0, Math.min(35, tech));

  // ── Experiencia (20)
  let experience = 14;
  if (/sin experiencia|no (se )?(requiere|necesita|hace falta) experiencia|no es necesaria experiencia|independientemente de su (aspecto fisico o )?experiencia/.test(t)) {
    experience = 20;
    reasons.push({ area: "Experiencia", text: "No se requiere experiencia." });
  } else if (/actores? profesionales|experiencia (demostrable|previa|en interpretacion)|videobook|formacion (actoral|en interpretacion)/.test(t)) {
    experience = 4;
    reasons.push({ area: "Experiencia", text: "Pide experiencia o formación actoral." });
  } else reasons.push({ area: "Experiencia", text: "Experiencia no especificada (la figuración no suele pedirla)." });

  // ── Pago (20)
  if (/no remunerad|sin remunerar|sin retribucion|colaboracion gratuita|voluntari/.test(t)) return { rejected: "Casting no remunerado" };
  let economic = 8;
  const eur = t.match(/(\d{2,4})\s*(?:€|euros)/g)?.map((x) => parseInt(x, 10)).filter((n) => n >= 30 && n <= 3000) ?? [];
  if (eur.length) {
    const max = Math.max(...eur);
    economic = max >= 100 ? 20 : max >= 60 ? 16 : 12;
    reasons.push({ area: "Pago", text: `Menciona ${eur.join("/")} € (por jornada u oferta; confirmar en la convocatoria).` });
  } else if (/remunerad|se paga|cache|convenio de figuracion|contrato/.test(t)) {
    economic = 14;
    reasons.push({ area: "Pago", text: "Remunerado (importe no publicado)." });
  } else reasons.push({ area: "Pago", text: "Pago no indicado: confirmar antes de inscribirte." });

  // ── Horario (15): L-V 07-15 trabajo principal; S-D 11-20 reparto.
  let schedule = 6;
  if (/fin(es)? de semana|sabado|domingo/.test(t)) {
    schedule = 0;
    reasons.push({ area: "Horario", text: "Rodaje en fin de semana: choca con el reparto (11-20)." });
  } else if (/\bnoche|nocturn|tarde/.test(t)) {
    schedule = 10;
    reasons.push({ area: "Horario", text: "Rodaje de tarde/noche: podría encajar tras las 15:00." });
  } else reasons.push({ area: "Horario", text: "Fechas no indicadas. Un día de rodaje entre semana exige pedir el día en tu trabajo." });

  // ── Ubicación (10)
  let geo = 3;
  if (distanceKm != null) {
    geo = distanceKm <= 50 ? 10 : distanceKm <= 120 ? 7 : distanceKm <= 250 ? 3 : 1;
    reasons.push({ area: "Ubicación", text: `A ~${distanceKm} km de Xàtiva (estimado).` });
  } else reasons.push({ area: "Ubicación", text: "Ubicación no reconocida: revisar en la noticia." });

  const total = Math.round(tech + experience + economic + schedule + geo);
  return { score: { tech, experience, economic, schedule, geo, total, reasons } };
}
