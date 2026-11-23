import { notFound } from "next/navigation";
import { NotesForm } from "@/components/NotesForm";
import { ApplyPrep } from "@/components/ApplyPrep";
import { buildLetter, experienceVerdict } from "@/lib/apply";
import { devExperienceYears } from "@/lib/profile";
import { defaultCv, parseCv } from "@/lib/cv";
import { FavButton, StatusSelect } from "@/components/OfferActions";
import { FitBadge, ModalityBadge, OfferStatusTag, Salary, ScoreBadge, fmtDate } from "@/components/ui";
import type { OfferRow } from "@/lib/queries";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NP = <span className="text-faint">No publicado</span>;
const CAT: Record<string, string> = {
  desarrollo: "Desarrollo web/software",
  sistemas_soporte: "Sistemas y soporte",
  erp_datos: "ERP, datos e integraciones",
  ecommerce_marketing: "E-commerce y marketing digital",
  complementario_digital: "Empleo digital complementario",
  otros: "Otros compatibles",
};
const SOURCE: Record<string, string> = { adzuna: "Adzuna", infojobs: "InfoJobs", jooble: "Jooble", remotive: "Remotive", jobicy: "Jobicy", himalayas: "Himalayas", remoteok: "Remote OK", arbeitnow: "Arbeitnow", manual: "Alta manual" };

export default async function OfferDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await supabaseServer();
  const [{ data }, { data: history }, { data: events }] = await Promise.all([
    sb.from("offers").select("*, user_offers(status, favorite, notes, applied_at, next_step, next_step_at)").eq("id", id).maybeSingle(),
    sb.from("offer_history").select("changed_at, event, field, old_value, new_value").eq("offer_id", id).order("changed_at", { ascending: false }).limit(50),
    sb.from("application_events").select("created_at, status, note").eq("offer_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (!data) notFound();
  const { data: cvRow } = await sb.from("cv_profiles").select("data").maybeSingle();
  const cv = parseCv(cvRow?.data) ?? defaultCv();
  const o = data as OfferRow & { description: string; tags: string[]; times_republished: number };
  const uo = o.user_offers?.[0];
  const bars: [string, number, number][] = [
    ["Técnica", o.score_tech, 35],
    ["Experiencia", o.score_experience, 20],
    ["Economía", o.score_economic, 20],
    ["Horario", o.score_schedule, 15],
    ["Ubicación", o.score_geo, 10],
  ];
  const rows: [string, React.ReactNode][] = [
    ["Identificador", <span key="i" className="font-mono">{o.short_id}</span>],
    ["Empresa", o.company_name ?? NP],
    ["Localidad", o.city ?? NP],
    ["Provincia", o.province ?? NP],
    ["País", o.country ?? (o.modality === "remoto" ? o.remote_region ?? NP : NP)],
    ["Modalidad", <ModalityBadge key="m" m={o.modality} />],
    ...(o.modality === "hibrido"
      ? ([
          ["Días presenciales", o.hybrid_days_onsite != null ? `${o.hybrid_days_onsite} por semana` : NP],
          ["% teletrabajo", o.remote_pct != null ? `${o.remote_pct}%` : NP],
        ] as [string, React.ReactNode][])
      : []),
    ["Distancia desde Xàtiva", o.distance_km != null ? `~${o.distance_km} km (línea recta × 1,25; estimado)` : o.modality === "remoto" ? "No aplica (remoto)" : <span className="text-faint">No verificado</span>],
    ["Objetivo", o.track === "principal" ? "A · Cambio de empleo" : "B · Ingresos complementarios"],
    ["Categoría", CAT[o.category] ?? o.category],
    ["Jornada", o.job_type ?? NP],
    ["Tipo de contrato", o.contract_type ?? NP],
    ["Salario", <Salary key="s" o={o} />],
    ["Salario bruto anual", o.salary_annual_min ? `${o.salary_annual_min.toLocaleString("es-ES")}${o.salary_annual_max && o.salary_annual_max !== o.salary_annual_min ? `–${o.salary_annual_max.toLocaleString("es-ES")}` : ""} €${o.salary_currency && o.salary_currency !== "EUR" ? " (convertido aprox.)" : ""}` : NP],
    ["Salario bruto mensual (12 pagas)", o.salary_monthly_min ? `${o.salary_monthly_min.toLocaleString("es-ES")}${o.salary_monthly_max && o.salary_monthly_max !== o.salary_monthly_min ? `–${o.salary_monthly_max.toLocaleString("es-ES")}` : ""} €` : NP],
    ["Neto mensual estimado", o.net_monthly_estimate ? `≈ ${o.net_monthly_estimate.toLocaleString("es-ES")} € (estimación: soltero, sin hijos, escala general)` : <span className="text-faint">No calculable</span>],
    ["Tecnologías", o.technologies.length ? o.technologies.join(", ") : NP],
    ["Experiencia exigida", o.experience_years != null ? `${o.experience_years} años` : o.seniority ? `Nivel ${o.seniority}` : NP],
    ["¿Puedes aplicar?", <span key="v" className={experienceVerdict(o, devExperienceYears()).tone}>{experienceVerdict(o, devExperienceYears()).label}</span>],
    ["Idiomas", o.languages.length ? o.languages.join(", ") : NP],
    ["Horario", o.schedule ?? NP],
    ["Compatibilidad horaria", <FitBadge key="f" f={o.schedule_fit} />],
    ["Fecha de publicación", o.published_at ? fmtDate(o.published_at) : NP],
    ["Fecha de detección", fmtDate(o.detected_at, true)],
    ["Última verificación", o.last_verified_at ? fmtDate(o.last_verified_at, true) : <span className="text-faint">No verificado</span>],
    ["Fuente", SOURCE[o.source_id] ?? o.source_id],
    ["Estado de la vacante", o.status === "activa" ? <span key="st" className="text-good">Activa</span> : <OfferStatusTag key="st" s={o.status} />],
  ];

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <div className="min-w-0 space-y-5">
        <div className="card p-5">
          <div className="flex items-start gap-4">
            <ScoreBadge score={o.score_total} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-semibold leading-snug">{o.title}</h1>
              <div className="mt-0.5 text-sm text-muted">{o.company_name ?? "Empresa no publicada"}</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className={`text-sm font-medium`}>{o.score_label}</span>
                <ModalityBadge m={o.modality} />
                <OfferStatusTag s={o.status} />
                {o.times_republished > 0 && <span className="chip text-info">Republicada {o.times_republished}×</span>}
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href={o.url} target="_blank" rel="noopener" className="btn-primary">
              Abrir oferta original ↗
            </a>
            <StatusSelect offerId={o.id} status={uo?.status ?? "pendiente"} />
            <FavButton offerId={o.id} favorite={!!uo?.favorite} />
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Compatibilidad y justificación</h2>
          <div className="grid gap-2.5 sm:grid-cols-5">
            {bars.map(([l, v, max]) => (
              <div key={l}>
                <div className="flex justify-between text-xs text-muted">
                  <span>{l}</span>
                  <span className="tabular-nums">
                    {v}/{max}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(v / max) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <ul className="mt-4 space-y-1.5 text-sm">
            {o.score_reasons.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="w-24 shrink-0 text-xs text-faint">{r.area}</span>
                <span className="text-muted">{r.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Descripción (extracto de la fuente)</h2>
          <div className="max-h-[480px] overflow-auto whitespace-pre-line text-sm leading-relaxed text-muted">{o.description || "La fuente no proporciona descripción. Ábrela en la web original."}</div>
        </div>
      </div>

      <div className="space-y-5">
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Preparar candidatura</h2>
          <ApplyPrep
            alreadySent={uo?.status === "enviada" || uo?.status === "entrevista" || uo?.status === "contratado"}
            d={{
              offerId: o.id,
              offerUrl: o.url,
              name: cv.personal.name,
              email: cv.personal.email,
              phone: cv.personal.phone,
              city: cv.personal.city,
              headline: cv.personal.headline,
              cvHref: "/cv",
              letter: buildLetter({ name: cv.personal.name, title: o.title, company: o.company_name, technologies: o.technologies, english: o.languages.includes("inglés") && !o.languages.includes("español") }),
            }}
          />
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Ficha</h2>
          <dl className="space-y-2 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-2">
                <dt className="text-xs text-faint">{k}</dt>
                <dd className="min-w-0 break-words text-fg/90">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Seguimiento</h2>
          <NotesForm
            offerId={o.id}
            notes={uo?.notes ?? ""}
            nextStep={uo?.next_step ?? ""}
            nextStepAt={uo?.next_step_at ? new Date(uo.next_step_at).toISOString().slice(0, 16) : ""}
          />
          {!!events?.length && (
            <ul className="mt-4 space-y-1 border-t border-line pt-3 text-xs text-muted">
              {events.map((e, i) => (
                <li key={i}>
                  {fmtDate(e.created_at, true)} · <b className="text-fg/80">{e.status}</b>
                  {e.note ? ` — ${e.note}` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Historial de la oferta</h2>
          <ul className="space-y-1.5 text-xs text-muted">
            {(history ?? []).map((h, i) => (
              <li key={i}>
                {fmtDate(h.changed_at, true)} · <b className="text-fg/80">{h.event}</b>
                {h.field ? ` ${h.field}: ${h.old_value ?? "—"} → ${h.new_value ?? "—"}` : h.new_value ? ` — ${h.new_value}` : ""}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
