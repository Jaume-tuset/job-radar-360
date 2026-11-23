import { AVAILABILITY } from "@/lib/profile";
import { experienceVerdict, progLangs } from "@/lib/apply";
import { devExperienceYears } from "@/lib/profile";
import type { OfferRow, Panel } from "@/lib/queries";
import { FavButton, StatusSelect } from "./OfferActions";
import { FitBadge, ModalityBadge, OfferLink, OfferStatusTag, Salary, ScoreBadge, SourceLink, StatusPill, fmtEur, relDays } from "./ui";

function place(o: OfferRow) {
  if (o.modality === "remoto") return o.remote_region ? truncate(o.remote_region, 40) : o.country ?? "Sin restricción publicada";
  return [o.city, o.province].filter(Boolean).join(", ") || "No publicado";
}
const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const titleCase = (s: string | null) => (s ? s.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : null);

function extraIncome(o: OfferRow) {
  if (o.salary_min == null) return { monthly: null, hours: null };
  let hourly: number | null = null;
  const fx = o.salary_currency === "USD" ? 0.9 : o.salary_currency === "GBP" ? 1.15 : 1;
  if (o.salary_period === "hora") hourly = (o.salary_max ?? o.salary_min) * fx;
  else if (o.salary_period === "mensual" || o.salary_period === "anual") hourly = ((o.salary_annual_max ?? o.salary_annual_min ?? 0) / 1760) || null;
  if (!hourly) return { monthly: null, hours: null };
  return { monthly: Math.round(hourly * AVAILABILITY.realisticExtraHoursMonth), hours: Math.ceil(600 / hourly) };
}

/** Datos extra de cada oferta: contrato, jornada, experiencia pedida y fecha de publicación. */
function Facts({ o }: { o: OfferRow }) {
  const langs = progLangs(o.technologies);
  const verdict = experienceVerdict(o, devExperienceYears());
  const items = [o.contract_type, o.job_type ? truncate(o.job_type, 30) : null].filter(Boolean) as string[];
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {items.map((t) => (
        <span key={t} className="chip">{t}</span>
      ))}
      {langs.map((t) => (
        <span key={`l-${t}`} className="chip text-info">{t}</span>
      ))}
      <span className={`chip ${verdict.tone}`}>{verdict.label}</span>
      {o.published_at && <span className="chip text-faint">publicada {relDays(o.published_at)}</span>}
    </div>
  );
}

/** Ingreso bruto mensual si la fuente da salario (anual/12 o mensual directo). */
function monthlyLine(o: OfferRow) {
  if (o.salary_is_estimate || o.salary_monthly_min == null) return null;
  const v = o.salary_monthly_max && o.salary_monthly_max !== o.salary_monthly_min ? `${fmtEur(o.salary_monthly_min)}–${fmtEur(o.salary_monthly_max)}` : fmtEur(o.salary_monthly_min);
  return `≈ ${v}/mes bruto`;
}

export function OfferList({ offers, panel }: { offers: OfferRow[]; panel: Panel }) {
  return (
    <div className="card overflow-hidden">
      {/* Escritorio */}
      <table className="hidden w-full text-sm lg:table">
        <thead className="border-b border-line">
          <tr>
            <th className="table-head px-4 py-2.5">Compat.</th>
            <th className="table-head px-2 py-2.5">Puesto · Empresa</th>
            <th className="table-head px-2 py-2.5">{panel === "remoto" ? "País / región" : "Ubicación"}</th>
            {panel === "hibrido" && <th className="table-head px-2 py-2.5">Presencialidad</th>}
            <th className="table-head px-2 py-2.5">{panel === "complementario" ? "Ingreso potencial" : "Salario"}</th>
            <th className="table-head px-2 py-2.5">{panel === "remoto" ? "Tecnologías · idioma" : "Horario"}</th>
            <th className="table-head px-2 py-2.5">Detectada</th>
            <th className="table-head px-2 py-2.5 text-right pr-4">Seguimiento</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {offers.map((o) => {
            const uo = o.user_offers?.[0];
            const extra = extraIncome(o);
            return (
              <tr key={o.id} className="align-top hover:bg-panel-2/60">
                <td className="px-4 py-3">
                  <ScoreBadge score={o.score_total} size="sm" />
                </td>
                <td className="max-w-[340px] px-2 py-3">
                  <div className="font-medium leading-snug">
                    <OfferLink o={o}>{o.title}</OfferLink>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <span>{o.company_name ?? "Empresa no publicada"}</span>
                    <ModalityBadge m={o.modality} />
                    {o.job_type && <span className="chip">{truncate(o.job_type, 30)}</span>}
                    <OfferStatusTag s={o.status} />
                    <StatusPill s={uo?.status} />
                  </div>
                  <Facts o={o} />
                </td>
                <td className="px-2 py-3 text-muted">
                  <div>{titleCase(place(o))}</div>
                  {o.distance_km != null && <div className="text-xs text-faint">~{o.distance_km} km (estimado)</div>}
                </td>
                {panel === "hibrido" && (
                  <td className="px-2 py-3 text-xs text-muted">
                    <div>{o.hybrid_days_onsite != null ? `${o.hybrid_days_onsite} días/semana en oficina` : "Días: no publicado"}</div>
                    <div>{o.remote_pct != null ? `${o.remote_pct}% teletrabajo` : "% teletrabajo no publicado"}</div>
                  </td>
                )}
                <td className="px-2 py-3">
                  {panel === "complementario" ? (
                    <div className="text-xs">
                      <Salary o={o} compact />
                      <div className="text-faint">
                        {extra.monthly ? `≈ ${fmtEur(extra.monthly)}/mes con ${AVAILABILITY.realisticExtraHoursMonth} h` : "Ingreso no calculable"}
                        {extra.hours ? ` · ${extra.hours} h para 600 €` : ""}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs">
                      <Salary o={o} />
                      {monthlyLine(o) && <div className="text-faint">{monthlyLine(o)}</div>}
                    </div>
                  )}
                </td>
                <td className="max-w-[220px] px-2 py-3 text-xs">
                  {panel === "remoto" ? (
                    <>
                      <div className="text-muted">{o.technologies.slice(0, 6).join(" · ") || "—"}</div>
                      <div className="text-faint">{o.languages.join(", ") || "Idioma no indicado"}</div>
                    </>
                  ) : (
                    <FitBadge f={o.schedule_fit} />
                  )}
                </td>
                <td className="px-2 py-3 text-xs text-muted">
                  <div>{relDays(o.detected_at)}</div>
                  <SourceLink o={o} />
                </td>
                <td className="px-2 py-3 pr-4">
                  <div className="flex items-center justify-end gap-1.5">
                    <StatusSelect offerId={o.id} status={uo?.status ?? "pendiente"} />
                    <FavButton offerId={o.id} favorite={!!uo?.favorite} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Móvil / tablet */}
      <ul className="divide-y divide-line lg:hidden">
        {offers.map((o) => {
          const uo = o.user_offers?.[0];
          const extra = extraIncome(o);
          return (
            <li key={o.id} className="p-4">
              <div className="flex gap-3">
                <ScoreBadge score={o.score_total} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium leading-snug">
                    <OfferLink o={o}>{o.title}</OfferLink>
                  </div>
                  <div className="text-xs text-muted">{o.company_name ?? "Empresa no publicada"}</div>
                  <Facts o={o} />
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <ModalityBadge m={o.modality} />
                    <OfferStatusTag s={o.status} />
                    <StatusPill s={uo?.status} />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted">
                    <div>{titleCase(place(o))}{o.distance_km != null ? ` · ~${o.distance_km} km` : ""}</div>
                    <div className="text-right">
                      <Salary o={o} compact />
                    </div>
                    {panel === "hibrido" && (
                      <div className="col-span-2">
                        {o.hybrid_days_onsite != null ? `${o.hybrid_days_onsite} días en oficina` : "Días en oficina: no publicado"} · {o.remote_pct != null ? `${o.remote_pct}% remoto` : "% remoto no publicado"}
                      </div>
                    )}
                    {panel === "complementario" && <div className="col-span-2 text-faint">{extra.monthly ? `≈ ${fmtEur(extra.monthly)}/mes con ${AVAILABILITY.realisticExtraHoursMonth} h` : "Ingreso no calculable"}</div>}
                    <div>
                      <FitBadge f={o.schedule_fit} />
                    </div>
                    <div className="text-right">{relDays(o.detected_at)}</div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <StatusSelect offerId={o.id} status={uo?.status ?? "pendiente"} />
                    <FavButton offerId={o.id} favorite={!!uo?.favorite} />
                    <span className="ml-auto text-xs">
                      <SourceLink o={o} />
                    </span>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
