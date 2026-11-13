"use client";

import { useActionState } from "react";
import { savePreferences } from "@/app/actions";
import type { Preferences } from "@/lib/types";

const MODS: [string, string][] = [["presencial", "Presencial"], ["remoto", "Remoto"], ["hibrido", "Híbrido"]];
const CATS: [string, string][] = [
  ["desarrollo", "Desarrollo web/software"],
  ["sistemas_soporte", "Sistemas y soporte"],
  ["erp_datos", "ERP, datos e integraciones"],
  ["ecommerce_marketing", "E-commerce y marketing"],
  ["complementario_digital", "Digital complementario"],
  ["otros", "Otros compatibles"],
];
const NOTIF: [keyof Preferences["notify"], string][] = [
  ["dailySummary", "Resumen diario"],
  ["newOffers", "Nuevas ofertas"],
  ["highMatch", "Compatibilidad > 85%"],
  ["salary", "Salarios interesantes"],
  ["closing", "Ofertas seguidas que se cierran"],
  ["failures", "Fallos de actualización"],
  ["email", "Canal: email"],
  ["push", "Canal: push"],
];

function Check({ name, value, checked, label }: { name: string; value?: string; checked: boolean; label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <input type="checkbox" name={name} value={value ?? "on"} defaultChecked={checked} className="accent-[#5b7cf0]" />
      {label}
    </label>
  );
}

export function PreferencesForm({ prefs, sources }: { prefs: Preferences; sources: { id: string; name: string; configured: boolean; terms: string }[] }) {
  const [state, action, pending] = useActionState(savePreferences, null);
  return (
    <form action={action} className="space-y-5">
      <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="text-sm font-semibold sm:col-span-2 lg:col-span-3">Criterios</h2>
        <div><label className="label">Distancia máxima prioritaria (km)</label><input name="maxDistanceKm" type="number" defaultValue={prefs.maxDistanceKm} className="input" /></div>
        <div><label className="label">Salario mínimo objetivo A (€ brutos/año)</label><input name="minSalaryAnnual" type="number" step={500} defaultValue={prefs.minSalaryAnnual} className="input" /></div>
        <div><label className="label">Ingreso extra objetivo B (€ brutos/mes)</label><input name="minMonthlyExtra" type="number" step={50} defaultValue={prefs.minMonthlyExtra} className="input" /></div>
        <div><label className="label">Alerta de salario desde (€/año)</label><input name="salaryAlertAnnual" type="number" step={1000} defaultValue={prefs.salaryAlertAnnual} className="input" /></div>
        <div><label className="label">Compatibilidad mínima para guardar</label><input name="minScoreToStore" type="number" min={0} max={90} defaultValue={prefs.minScoreToStore} className="input" /></div>
        <div><label className="label">Idiomas (coma)</label><input name="languages" defaultValue={prefs.languages.join(", ")} className="input" /></div>
        <div className="sm:col-span-2 lg:col-span-3"><label className="label">Tecnologías prioritarias (coma)</label><input name="priorityTechs" defaultValue={prefs.priorityTechs.join(", ")} className="input" /></div>
        <div className="sm:col-span-2 lg:col-span-3"><label className="label">Empresas excluidas (competidores; coma)</label><input name="excludedCompanies" defaultValue={prefs.excludedCompanies.join(", ")} className="input" /></div>
        <div className="sm:col-span-2 lg:col-span-3"><label className="label">Palabras excluidas (coma)</label><input name="excludedKeywords" defaultValue={prefs.excludedKeywords.join(", ")} className="input" /></div>
      </section>

      <section className="card grid gap-5 p-5 md:grid-cols-3">
        <div>
          <h2 className="mb-2 text-sm font-semibold">Modalidades</h2>
          <div className="space-y-1.5">{MODS.map(([v, l]) => <Check key={v} name="modalities" value={v} checked={prefs.modalities.includes(v as never)} label={l} />)}</div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold">Categorías</h2>
          <div className="space-y-1.5">{CATS.map(([v, l]) => <Check key={v} name="categories" value={v} checked={prefs.categories.includes(v as never)} label={l} />)}</div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold">Notificaciones</h2>
          <div className="space-y-1.5">{NOTIF.map(([k, l]) => <Check key={k} name={`n_${k}`} checked={prefs.notify[k]} label={l} />)}</div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold">Fuentes de búsqueda</h2>
        <p className="mb-3 text-xs text-muted">Solo APIs oficiales o autorizadas. Las que necesitan clave se activan al añadir la variable de entorno en Vercel.</p>
        <div className="grid gap-2 md:grid-cols-2">
          {sources.map((s) => (
            <label key={s.id} className="flex items-start gap-2 rounded-lg border border-line p-3 text-sm">
              <input type="checkbox" name="sourcesEnabled" value={s.id} defaultChecked={prefs.sourcesEnabled.includes(s.id)} className="mt-1 accent-[#5b7cf0]" />
              <span>
                <span className="font-medium">{s.name}</span>{" "}
                {s.configured ? <span className="text-xs text-good">configurada</span> : <span className="text-xs text-warn">falta clave</span>}
                <span className="block text-xs text-muted">{s.terms}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="card p-5 text-sm text-muted">
        <h2 className="mb-1 text-sm font-semibold text-fg">Horarios y frecuencia</h2>
        Ejecución automática diaria a las <b className="text-fg">15:00 Europe/Madrid</b> (pg_cron en Supabase, con reintentos a las 15:45/16:30 si falla).
        Disponibilidad usada en el cálculo: L-V 07-15 empleo principal · S-D 11-20 reparto · tardes laborables libres (jueves desde 18:30). Para cambiar la hora, edita
        <code className="mx-1 rounded bg-panel-2 px-1">supabase/migrations/0002_cron.sql</code> (ver docs/MANTENIMIENTO.md).
      </section>

      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Guardando…" : "Guardar configuración"}</button>
        {state?.error && <span className="text-sm text-bad">{state.error}</span>}
        {state?.ok && <span className="text-sm text-good">Guardado. Se aplica en la próxima ejecución.</span>}
      </div>
    </form>
  );
}
