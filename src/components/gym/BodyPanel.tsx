"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteMeasurement, deletePhoto, photoUrl, registerPhoto, saveMeasurement } from "@/app/gym-body-actions";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { LineChart } from "./Charts";

export interface Measurement {
  id: string;
  measured_on: string;
  weight_kg: number | null;
  height_cm: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  hip_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  notes: string | null;
}

export interface Photo {
  id: string;
  taken_on: string;
  measurement_id: string | null;
}

const FIELDS: { key: keyof Measurement; label: string }[] = [
  { key: "weight_kg", label: "Peso (kg)" },
  { key: "height_cm", label: "Altura (cm)" },
  { key: "waist_cm", label: "Cintura (cm)" },
  { key: "chest_cm", label: "Pecho (cm)" },
  { key: "hip_cm", label: "Cadera (cm)" },
  { key: "arm_cm", label: "Brazo (cm)" },
  { key: "thigh_cm", label: "Muslo (cm)" },
];

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_PHOTO = 10 * 1024 * 1024;
const safeName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-60);

function Thumb({ photo, onDelete }: { photo: Photo; onDelete: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    photoUrl(photo.id).then((r) => {
      if (!alive) return;
      if (r.ok && r.url) setUrl(r.url);
      else setErr(r.ok ? "Sin enlace" : r.error);
    });
    return () => {
      alive = false;
    };
  }, [photo.id]);
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-panel-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto de progreso del ${photo.taken_on}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
      ) : (
        <div className="flex aspect-[3/4] items-center justify-center text-xs text-faint">{err ?? "Cargando…"}</div>
      )}
      <figcaption className="flex items-center justify-between gap-2 p-2 text-xs text-muted">
        <span>{new Date(photo.taken_on).toLocaleDateString("es-ES", { dateStyle: "medium" })}</span>
        <button type="button" className="text-bad underline" onClick={onDelete}>Borrar</button>
      </figcaption>
    </figure>
  );
}

export function BodyPanel({ userId, measurements, photos }: { userId: string; measurements: Measurement[]; photos: Photo[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ measuredOn: new Date().toISOString().slice(0, 10), weight: "", height: "", waist: "", chest: "", hip: "", arm: "", thigh: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [cmpA, setCmpA] = useState<string>(measurements[1]?.id ?? "");
  const [cmpB, setCmpB] = useState<string>(measurements[0]?.id ?? "");

  const asc = useMemo(() => [...measurements].sort((a, b) => (a.measured_on < b.measured_on ? -1 : 1)), [measurements]);
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await saveMeasurement({
      measuredOn: form.measuredOn,
      weightKg: num(form.weight),
      heightCm: num(form.height),
      waistCm: num(form.waist),
      chestCm: num(form.chest),
      hipCm: num(form.hip),
      armCm: num(form.arm),
      thighCm: num(form.thigh),
      notes: form.notes.trim() || null,
    });
    setBusy(false);
    if (!r.ok) return setMsg({ error: r.error });
    setMsg({ ok: r.message });
    setForm((f) => ({ ...f, weight: "", height: "", waist: "", chest: "", hip: "", arm: "", thigh: "", notes: "" }));
    router.refresh();
  }

  async function upload(file: File) {
    if (!ACCEPT.split(",").includes(file.type)) return setMsg({ error: "Solo JPG, PNG o WebP." });
    if (file.size > MAX_PHOTO) return setMsg({ error: "Máximo 10 MB por foto." });
    setBusy(true);
    setMsg(null);
    try {
      const takenOn = form.measuredOn;
      const path = `${userId}/${takenOn}-${Date.now()}-${safeName(file.name)}`;
      const sb = supabaseBrowser();
      const { error } = await sb.storage.from("progreso").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error(error.message);
      const r = await registerPhoto({ path, takenOn, measurementId: measurements.find((m) => m.measured_on === takenOn)?.id ?? null });
      if (!r.ok) throw new Error(r.error);
      setMsg({ ok: "Foto guardada en tu carpeta privada." });
      router.refresh();
    } catch (err) {
      setMsg({ error: `No se pudo subir: ${(err as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  const cmpRows = (() => {
    const a = measurements.find((m) => m.id === cmpA);
    const b = measurements.find((m) => m.id === cmpB);
    if (!a || !b) return null;
    return FIELDS.map((f) => {
      const va = a[f.key] as number | null;
      const vb = b[f.key] as number | null;
      return { label: f.label, a: va, b: vb, diff: va != null && vb != null ? Math.round((vb - va) * 10) / 10 : null };
    });
  })();

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4" aria-label="Nueva medición">
        <h2 className="text-sm font-semibold sm:col-span-2 lg:col-span-4">Nueva medición</h2>
        <label className="text-xs text-muted">Fecha<input type="date" className="input mt-1 w-full" value={form.measuredOn} onChange={(e) => setForm({ ...form, measuredOn: e.target.value })} required /></label>
        {FIELDS.map((f) => {
          const key = { weight_kg: "weight", height_cm: "height", waist_cm: "waist", chest_cm: "chest", hip_cm: "hip", arm_cm: "arm", thigh_cm: "thigh" }[f.key as string] as keyof typeof form;
          return (
            <label key={f.key} className="text-xs text-muted">
              {f.label}
              <input className="input mt-1 w-full" inputMode="decimal" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          );
        })}
        <label className="text-xs text-muted sm:col-span-2 lg:col-span-4">Notas<input className="input mt-1 w-full" maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
        <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
          <button className="btn-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar medición"}</button>
          {msg?.ok && <span className="text-sm text-good" role="status">{msg.ok}</span>}
          {msg?.error && <span className="text-sm text-bad" role="alert">{msg.error}</span>}
        </div>
      </form>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-sm font-semibold">Peso</h2>
          <div className="mt-3"><LineChart data={asc.map((m) => ({ label: m.measured_on.slice(5), value: m.weight_kg }))} ariaLabel="Evolución del peso" unit=" kg" /></div>
        </section>
        <section className="card p-5">
          <h2 className="text-sm font-semibold">Cintura</h2>
          <div className="mt-3"><LineChart data={asc.map((m) => ({ label: m.measured_on.slice(5), value: m.waist_cm }))} ariaLabel="Evolución de la cintura" unit=" cm" /></div>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="text-sm font-semibold">Comparar dos fechas</h2>
        {measurements.length < 2 ? (
          <p className="mt-2 text-sm text-muted">Necesitas al menos dos mediciones para comparar.</p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <select className="input w-auto" value={cmpA} onChange={(e) => setCmpA(e.target.value)} aria-label="Fecha inicial">
                {measurements.map((m) => <option key={m.id} value={m.id}>{m.measured_on}</option>)}
              </select>
              <span className="self-center text-muted">→</span>
              <select className="input w-auto" value={cmpB} onChange={(e) => setCmpB(e.target.value)} aria-label="Fecha final">
                {measurements.map((m) => <option key={m.id} value={m.id}>{m.measured_on}</option>)}
              </select>
            </div>
            {cmpRows && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-faint"><tr><th className="py-1">Medida</th><th className="text-right">Inicio</th><th className="text-right">Final</th><th className="text-right">Cambio</th></tr></thead>
                  <tbody>
                    {cmpRows.map((r) => (
                      <tr key={r.label} className="border-t border-line">
                        <td className="py-1.5">{r.label}</td>
                        <td className="text-right tabular-nums">{r.a ?? "–"}</td>
                        <td className="text-right tabular-nums">{r.b ?? "–"}</td>
                        <td className={`text-right tabular-nums ${r.diff == null ? "text-faint" : r.diff < 0 ? "text-good" : r.diff > 0 ? "text-warn" : ""}`}>{r.diff == null ? "–" : `${r.diff > 0 ? "+" : ""}${r.diff}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold">Historial de mediciones</h2>
        {measurements.length === 0 ? <p className="mt-2 text-sm text-muted">Sin mediciones todavía.</p> : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {measurements.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="tabular-nums">{m.measured_on}</span>
                <span className="text-xs text-muted">{FIELDS.filter((f) => m[f.key] != null).map((f) => `${f.label.split(" ")[0]} ${m[f.key]}`).join(" · ") || "sin medidas"}</span>
                <button type="button" className="text-xs text-bad underline" onClick={async () => {
                  if (!confirm(`¿Borrar la medición del ${m.measured_on}?`)) return;
                  const r = await deleteMeasurement(m.id);
                  if (!r.ok) setMsg({ error: r.error }); else router.refresh();
                }}>Borrar</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Fotos de progreso</h2>
            <p className="text-xs text-muted">Privadas: solo tú las ves, con enlaces que caducan en 60 segundos.</p>
          </div>
          <label className="btn-primary cursor-pointer">
            Subir foto
            <input type="file" accept={ACCEPT} className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
          </label>
        </div>
        {photos.length === 0 ? <p className="mt-3 text-sm text-muted">Todavía no hay fotos.</p> : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p) => (
              <Thumb key={p.id} photo={p} onDelete={async () => {
                if (!confirm("¿Borrar esta foto? No se puede deshacer.")) return;
                const r = await deletePhoto(p.id);
                if (!r.ok) setMsg({ error: r.error }); else router.refresh();
              }} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
