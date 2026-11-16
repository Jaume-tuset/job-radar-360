"use client";

import { useActionState, useTransition } from "react";
import { addCustomFeed, removeCustomFeed, saveSourceSettings, toggleCustomFeed } from "@/app/sources-actions";
import type { CustomFeed, Preferences } from "@/lib/types";

export interface SourceInfo {
  id: string;
  name: string;
  scope: string;
  terms: string;
  configured: boolean;
  env: string[];
  signupUrl?: string;
  lastOkAt: string | null;
  lastError: string | null;
  lastRun?: { status: string; fetched: number; kept: number; error?: string };
}

const REGIONS: [string, string][] = [
  ["spain", "España"],
  ["europe", "Europa / UE / zona horaria CET"],
  ["worldwide", "Todo el mundo (Worldwide / Anywhere)"],
];

function Msg({ s }: { s: { ok?: string; error?: string } | null }) {
  if (!s) return null;
  return s.error ? <span className="text-sm text-bad">{s.error}</span> : <span className="text-sm text-good">{s.ok}</span>;
}

export function SourceSettingsForm({ prefs, sources }: { prefs: Preferences; sources: SourceInfo[] }) {
  const [state, action, pending] = useActionState(saveSourceSettings, null);
  const extra = prefs.remoteRegions.filter((r) => !REGIONS.some(([k]) => k === r));
  return (
    <form action={action} className="space-y-5">
      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold">Fuentes automáticas</h2>
        <p className="mb-3 text-xs text-muted">Solo APIs oficiales o autorizadas. Desmarca una fuente para dejar de consultarla.</p>
        <div className="grid gap-2 md:grid-cols-2">
          {sources.filter((s) => s.id !== "rss").map((s) => (
            <label key={s.id} className="flex items-start gap-2 rounded-lg border border-line p-3 text-sm">
              <input type="checkbox" name="sourcesEnabled" value={s.id} defaultChecked={prefs.sourcesEnabled.includes(s.id)} className="mt-1 accent-[#5b7cf0]" />
              <span className="min-w-0">
                <span className="font-medium">{s.name}</span>{" "}
                {s.configured ? <span className="text-xs text-good">activa</span> : <span className="text-xs text-warn">falta clave</span>}
                <span className="block text-xs text-fg/80">{s.scope}</span>
                {s.lastRun && (
                  <span className="block text-xs text-muted">
                    Última búsqueda: {s.lastRun.status === "ok" ? `${s.lastRun.fetched} recibidas → ${s.lastRun.kept} guardadas` : s.lastRun.status === "skipped" ? "omitida" : `error: ${s.lastRun.error ?? ""}`}
                  </span>
                )}
                {!s.configured && (
                  <span className="mt-1 block text-xs text-muted">
                    Necesita {s.env.join(" y ")} en Vercel.{" "}
                    {s.signupUrl && (
                      <a href={s.signupUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                        Pedir clave gratuita ↗
                      </a>
                    )}
                  </span>
                )}
                <span className="block text-xs text-muted/80">{s.terms}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="card grid gap-5 p-5 md:grid-cols-2">
        <div>
          <h2 className="mb-1 text-sm font-semibold">Países aceptados para remoto</h2>
          <p className="mb-2 text-xs text-muted">Una oferta remota se guarda si admite candidatos de alguna de estas regiones. Las que exigen residir en EE. UU. se descartan siempre.</p>
          <div className="space-y-1.5">
            {REGIONS.map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="regions" value={k} defaultChecked={prefs.remoteRegions.includes(k)} className="accent-[#5b7cf0]" />
                {l}
              </label>
            ))}
          </div>
          <label className="label mt-3">Otros países (en inglés, separados por coma)</label>
          <input name="extraRegions" defaultValue={extra.join(", ")} placeholder="portugal, united kingdom, latam" className="input" />
        </div>
        <div>
          <h2 className="mb-1 text-sm font-semibold">Dónde buscar presencial e híbrido</h2>
          <p className="mb-2 text-xs text-muted">Localidades que se consultan en Adzuna y Jooble (la primera es la principal). La distancia se sigue midiendo desde Xàtiva.</p>
          <label className="label">Localidades (coma)</label>
          <input name="localPlaces" defaultValue={prefs.localPlaces.join(", ")} className="input" />
        </div>
      </section>

      <section className="card grid gap-5 p-5 md:grid-cols-2">
        <div>
          <h2 className="mb-1 text-sm font-semibold">Búsquedas técnicas extra</h2>
          <p className="mb-2 text-xs text-muted">Se añaden a las de serie (desarrollador web, PHP, WordPress, PrestaShop, Odoo, soporte…).</p>
          <textarea name="searchTerms" rows={4} defaultValue={prefs.searchTerms.join("\n")} placeholder={"vue\nshopify\ntécnico de sistemas"} className="input" />
        </div>
        <div>
          <h2 className="mb-1 text-sm font-semibold">Empleos no técnicos cerca de casa</h2>
          <label className="mb-2 flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" name="includeNonTech" defaultChecked={prefs.includeNonTech} className="accent-[#5b7cf0]" />
            Buscar también hostelería, comercio y administración
          </label>
          <p className="mb-2 text-xs text-muted">Aparecen en el panel que corresponda con tope de 59 (categoría secundaria). Si el horario choca con tu jornada o tus fines de semana se marca como incompatible.</p>
          <textarea name="nonTechTerms" rows={4} defaultValue={prefs.nonTechTerms.join("\n")} className="input" />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold">Castings y figuración</h2>
        <p className="mb-3 text-xs text-muted">
          Convocatorias de figuración remuneradas en España (panel <b>Castings</b>). Se descartan las que no pagan, las que piden una edad o sexo que no es el tuyo y las que buscan expresamente otro origen. Fines de semana y mañanas laborables se marcan como conflicto de horario.
        </p>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="flex items-center gap-2 text-sm text-muted sm:col-span-4">
            <input type="checkbox" name="castingEnabled" defaultChecked={prefs.castingProfile.enabled} className="accent-[#5b7cf0]" />
            Buscar castings y figuración
          </label>
          <div><label className="label">Edad</label><input name="castingAge" type="number" min={16} max={99} defaultValue={prefs.castingProfile.age} className="input" /></div>
          <div>
            <label className="label">Sexo</label>
            <select name="castingGender" defaultValue={prefs.castingProfile.gender} className="input">
              <option value="hombre">Hombre</option>
              <option value="mujer">Mujer</option>
            </select>
          </div>
          <label className="flex items-end gap-2 pb-2 text-sm text-muted sm:col-span-2">
            <input type="checkbox" name="castingSpanish" defaultChecked={prefs.castingProfile.spanish} className="accent-[#5b7cf0]" />
            Nacionalidad española / castellano nativo
          </label>
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Guardando…" : "Guardar fuentes"}</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

export function FeedsManager({ feeds }: { feeds: CustomFeed[] }) {
  const [state, action, pending] = useActionState(addCustomFeed, null);
  const [busy, start] = useTransition();
  return (
    <section className="card p-5">
      <h2 className="mb-1 text-sm font-semibold">Añadir fuente (feed RSS/Atom)</h2>
      <p className="mb-3 text-xs text-muted">
        Muchas páginas de empleo de empresas, ayuntamientos y portales publican un feed RSS. Pega la dirección del feed (suele terminar en <code>/feed</code>, <code>.rss</code> o <code>.xml</code>). Se comprueba al añadirlo y se consulta en cada búsqueda diaria.
      </p>
      <form action={action} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
        <input name="name" required placeholder="Nombre (p. ej. Ayto. Xàtiva)" className="input" />
        <input name="url" required type="url" placeholder="https://…/feed" className="input" />
        <button className="btn-primary" disabled={pending}>{pending ? "Comprobando…" : "Añadir"}</button>
      </form>
      <div className="mt-2"><Msg s={state} /></div>
      {feeds.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
          {feeds.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
              <span className="font-medium">{f.name}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted">{f.url}</span>
              <button type="button" className="btn" disabled={busy} onClick={() => start(() => toggleCustomFeed(f.id))}>{f.enabled ? "Pausar" : "Activar"}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => start(() => removeCustomFeed(f.id))}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
