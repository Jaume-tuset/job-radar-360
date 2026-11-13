"use client";

import Link from "next/link";
import { useActionState } from "react";
import { addManualOffer } from "@/app/actions";
import { MANUAL_SOURCES } from "@/lib/sources/manual";

export function ManualOfferForm() {
  const [state, action, pending] = useActionState(addManualOffer, null);
  return (
    <form action={action} className="card grid gap-3 p-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label">URL directa de la vacante *</label>
        <input name="url" type="url" required className="input" placeholder="https://www.linkedin.com/jobs/view/…" />
      </div>
      <div>
        <label className="label">Puesto *</label>
        <input name="title" required className="input" />
      </div>
      <div>
        <label className="label">Empresa *</label>
        <input name="company" required className="input" />
      </div>
      <div>
        <label className="label">Fuente *</label>
        <select name="sourceName" className="input">
          {MANUAL_SOURCES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Modalidad *</label>
        <select name="modality" className="input">
          <option value="presencial">Presencial</option>
          <option value="hibrido">Híbrido</option>
          <option value="remoto">Remoto</option>
          <option value="no_verificado">No verificada</option>
        </select>
      </div>
      <div>
        <label className="label">Localidad</label>
        <input name="city" className="input" placeholder="Valencia, Alzira…" />
      </div>
      <div>
        <label className="label">Jornada</label>
        <input name="jobType" className="input" placeholder="Completa, media jornada, freelance…" />
      </div>
      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
        <div>
          <label className="label">Salario mín. (solo si está publicado)</label>
          <input name="salaryMin" type="number" min={0} className="input" />
        </div>
        <div>
          <label className="label">Salario máx.</label>
          <input name="salaryMax" type="number" min={0} className="input" />
        </div>
        <div>
          <label className="label">Periodo</label>
          <select name="salaryPeriod" className="input">
            <option value="">—</option>
            <option value="anual">Anual</option>
            <option value="mensual">Mensual</option>
            <option value="hora">Por hora</option>
          </select>
        </div>
      </div>
      <div>
        <label className="label">Fecha de publicación</label>
        <input name="publishedAt" type="date" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Descripción / requisitos (pegar texto de la oferta para puntuarla bien)</label>
        <textarea name="description" rows={8} className="input" />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Guardando…" : "Guardar y puntuar"}
        </button>
        {state?.error && <span className="text-sm text-bad">{state.error}</span>}
        {state?.ok && (
          <span className="text-sm text-good">
            Guardada. {state.warning && <span className="text-warn">{state.warning}. </span>}
            <Link className="underline" href={`/ofertas/${state.id}`}>
              Ver ficha
            </Link>
          </span>
        )}
      </div>
    </form>
  );
}
