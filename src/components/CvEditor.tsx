"use client";

import { useState, useTransition } from "react";
import { saveCv } from "@/app/cv-actions";
import type { CvData } from "@/lib/cv";

const input = "input w-full";
const addBtn = "btn text-xs";

function Field({ label, value, onChange, multi, placeholder }: { label: string; value: string; onChange: (v: string) => void; multi?: boolean; placeholder?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {multi ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={4} placeholder={placeholder} className={input} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={input} />
      )}
    </div>
  );
}

/** Vista previa en papel blanco; al imprimir solo se imprime este bloque (#cv-print). */
export function CvPreview({ cv }: { cv: CvData }) {
  const p = cv.personal;
  const contact = [p.email, p.phone, p.city, p.website].filter(Boolean).join("  ·  ");
  return (
    <div id="cv-print" className="rounded-lg bg-white p-8 text-[13px] leading-relaxed text-neutral-900 shadow-lg">
      <h1 className="text-2xl font-bold">{p.name || "Tu nombre"}</h1>
      {p.headline && <div className="text-sm font-medium text-neutral-600">{p.headline}</div>}
      {contact && <div className="mt-1 text-xs text-neutral-500">{contact}</div>}
      {p.summary && <p className="mt-3">{p.summary}</p>}

      {cv.experience.length > 0 && (
        <section className="mt-5">
          <h2 className="border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide">Experiencia</h2>
          {cv.experience.map((e, i) => (
            <div key={i} className="mt-2">
              <div className="flex justify-between gap-2 font-semibold">
                <span>{e.role}{e.company ? ` · ${e.company}` : ""}</span>
                <span className="text-xs font-normal text-neutral-500">{e.period}</span>
              </div>
              {e.description && <div className="whitespace-pre-line text-neutral-700">{e.description}</div>}
            </div>
          ))}
        </section>
      )}

      {cv.education.length > 0 && (
        <section className="mt-5">
          <h2 className="border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide">Formación</h2>
          {cv.education.map((e, i) => (
            <div key={i} className="mt-1 flex justify-between gap-2">
              <span><b>{e.title}</b>{e.school ? ` · ${e.school}` : ""}</span>
              <span className="text-xs text-neutral-500">{e.period}</span>
            </div>
          ))}
        </section>
      )}

      {cv.skills.length > 0 && (
        <section className="mt-5">
          <h2 className="border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide">Competencias</h2>
          <div className="mt-1">{cv.skills.join(" · ")}</div>
        </section>
      )}

      {(cv.languages.length > 0 || cv.certifications.length > 0) && (
        <div className="mt-5 grid grid-cols-2 gap-4">
          {cv.languages.length > 0 && (
            <section>
              <h2 className="border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide">Idiomas</h2>
              {cv.languages.map((l, i) => (
                <div key={i}>{l.name}{l.level ? ` · ${l.level}` : ""}</div>
              ))}
            </section>
          )}
          {cv.certifications.length > 0 && (
            <section>
              <h2 className="border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide">Certificados</h2>
              {cv.certifications.map((c, i) => (
                <div key={i}>{c.name}{c.year ? ` (${c.year})` : ""}</div>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export function CvEditor({ initial }: { initial: CvData }) {
  const [cv, setCv] = useState<CvData>(initial);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();

  const setP = (k: keyof CvData["personal"], v: string) => setCv((c) => ({ ...c, personal: { ...c.personal, [k]: v } }));
  const list = <K extends "experience" | "education" | "languages" | "certifications">(k: K) => ({
    add: (item: CvData[K][number]) => setCv((c) => ({ ...c, [k]: [...c[k], item] })),
    update: (i: number, patch: Partial<CvData[K][number]>) => setCv((c) => ({ ...c, [k]: c[k].map((x: CvData[K][number], j: number) => (j === i ? { ...x, ...patch } : x)) })),
    remove: (i: number) => setCv((c) => ({ ...c, [k]: c[k].filter((_: unknown, j: number) => j !== i) })),
  });
  const exp = list("experience");
  const edu = list("education");
  const lang = list("languages");
  const cert = list("certifications");

  const save = () => {
    setMsg(null);
    start(async () => {
      const r = await saveCv(JSON.stringify(cv));
      setMsg(r as { ok?: string; error?: string });
    });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-4">
        <section className="card space-y-3 p-5">
          <h2 className="text-sm font-semibold">Datos personales</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nombre completo" value={cv.personal.name} onChange={(v) => setP("name", v)} />
            <Field label="Titular / puesto" value={cv.personal.headline} onChange={(v) => setP("headline", v)} />
            <Field label="Email" value={cv.personal.email} onChange={(v) => setP("email", v)} />
            <Field label="Teléfono" value={cv.personal.phone} onChange={(v) => setP("phone", v)} />
            <Field label="Ciudad" value={cv.personal.city} onChange={(v) => setP("city", v)} />
            <Field label="Web / portfolio" value={cv.personal.website} onChange={(v) => setP("website", v)} />
          </div>
          <Field label="Resumen profesional" value={cv.personal.summary} onChange={(v) => setP("summary", v)} multi placeholder="Dos o tres líneas sobre ti y lo que buscas" />
        </section>

        <section className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Experiencia</h2>
            <button type="button" className={addBtn} onClick={() => exp.add({ company: "", role: "", period: "", description: "" })}>+ Añadir</button>
          </div>
          {cv.experience.map((e, i) => (
            <div key={i} className="space-y-2 rounded-lg border border-line p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <input value={e.role} onChange={(ev) => exp.update(i, { role: ev.target.value })} placeholder="Puesto" className={input} />
                <input value={e.company} onChange={(ev) => exp.update(i, { company: ev.target.value })} placeholder="Empresa" className={input} />
                <input value={e.period} onChange={(ev) => exp.update(i, { period: ev.target.value })} placeholder="Periodo (ej. jul 2025 – actualidad)" className={input} />
              </div>
              <textarea value={e.description} onChange={(ev) => exp.update(i, { description: ev.target.value })} rows={3} placeholder="Funciones y logros (una línea por punto)" className={input} />
              <button type="button" className="text-xs text-bad underline" onClick={() => exp.remove(i)}>Quitar</button>
            </div>
          ))}
        </section>

        <section className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Formación</h2>
            <button type="button" className={addBtn} onClick={() => edu.add({ title: "", school: "", period: "" })}>+ Añadir</button>
          </div>
          {cv.education.map((e, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_auto]">
              <input value={e.title} onChange={(ev) => edu.update(i, { title: ev.target.value })} placeholder="Título" className={input} />
              <input value={e.school} onChange={(ev) => edu.update(i, { school: ev.target.value })} placeholder="Centro" className={input} />
              <input value={e.period} onChange={(ev) => edu.update(i, { period: ev.target.value })} placeholder="Año" className={input} />
              <button type="button" className="text-xs text-bad underline" onClick={() => edu.remove(i)}>Quitar</button>
            </div>
          ))}
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="text-sm font-semibold">Competencias</h2>
          <Field label="Separadas por coma" value={cv.skills.join(", ")} onChange={(v) => setCv((c) => ({ ...c, skills: v.split(",").map((x) => x.trim()).filter(Boolean) }))} placeholder="WordPress, PHP, Odoo, PrestaShop…" />
        </section>

        <section className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Idiomas</h2>
            <button type="button" className={addBtn} onClick={() => lang.add({ name: "", level: "" })}>+ Añadir</button>
          </div>
          {cv.languages.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <input value={l.name} onChange={(ev) => lang.update(i, { name: ev.target.value })} placeholder="Idioma" className={input} />
              <input value={l.level} onChange={(ev) => lang.update(i, { level: ev.target.value })} placeholder="Nivel (B2, nativo…)" className={input} />
              <button type="button" className="text-xs text-bad underline" onClick={() => lang.remove(i)}>Quitar</button>
            </div>
          ))}
        </section>

        <section className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Certificados y cursos</h2>
            <button type="button" className={addBtn} onClick={() => cert.add({ name: "", year: "" })}>+ Añadir</button>
          </div>
          {cv.certifications.map((c, i) => (
            <div key={i} className="grid grid-cols-[2fr_1fr_auto] gap-2">
              <input value={c.name} onChange={(ev) => cert.update(i, { name: ev.target.value })} placeholder="Nombre" className={input} />
              <input value={c.year} onChange={(ev) => cert.update(i, { year: ev.target.value })} placeholder="Año" className={input} />
              <button type="button" className="text-xs text-bad underline" onClick={() => cert.remove(i)}>Quitar</button>
            </div>
          ))}
        </section>

        <div className="sticky bottom-2 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel/95 p-3 backdrop-blur">
          <button type="button" onClick={save} disabled={pending} className="btn-primary">{pending ? "Guardando…" : "Guardar CV"}</button>
          <button type="button" onClick={() => window.print()} className="btn">Imprimir / PDF</button>
          {msg?.ok && <span className="text-sm text-good">{msg.ok}</span>}
          {msg?.error && <span className="text-sm text-bad">{msg.error}</span>}
        </div>
      </div>

      <div className="xl:sticky xl:top-4 xl:self-start">
        <div className="mb-2 text-xs text-muted">Vista previa</div>
        <CvPreview cv={cv} />
      </div>
    </div>
  );
}
