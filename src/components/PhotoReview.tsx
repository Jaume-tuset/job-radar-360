"use client";

import { useRef, useState } from "react";
import { savePantryItems } from "@/app/nevera-actions";
import { supabaseBrowser } from "@/lib/supabase/browser";

const CATS: [string, string][] = [
  ["lacteos", "Lácteos"], ["carne", "Carne"], ["pescado", "Pescado"], ["fruta", "Fruta"], ["verdura", "Verdura"],
  ["pan_cereales", "Pan y cereales"], ["bebidas", "Bebidas"], ["conservas", "Conservas"], ["congelados", "Congelados"],
  ["condimentos", "Condimentos"], ["dulces", "Dulces"], ["higiene_limpieza", "Higiene y limpieza"], ["otros", "Otros"],
];

type Draft = {
  name: string; brand: string | null; category: string; quantity: number; unit: string; estimated_content: string | null;
  expires_on: string | null; date_type: "caducidad" | "consumo_preferente" | null; date_confidence: number;
  identification_confidence: number; needs_confirmation: boolean; storage_location: "nevera" | "congelador" | "despensa";
  storage_info: string | null; crop_path: string | null; width: number | null; height: number | null;
};

const pct = (n: number) => `${Math.round(n * 100)} %`;
const img = (p: string) => `/api/nevera/foto?path=${encodeURIComponent(p)}`;

/** Foto → análisis con IA → revisión de cada producto → guardar. Nada entra sin confirmarlo. */
export function PhotoReview({ userId }: { userId: string }) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);
  const [originalPath, setOriginalPath] = useState<string | null>(null);
  const [uploadPath, setUploadPath] = useState<string | null>(null);
  const [items, setItems] = useState<Draft[] | null>(null);
  const [fixed, setFixed] = useState(false);
  const [dup, setDup] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);

  async function upload(): Promise<string | null> {
    const f = file.current?.files?.[0];
    if (!f) { setMsg({ error: "Elige una foto." }); return null; }
    if (f.size > 5 * 1024 * 1024) { setMsg({ error: "La foto pasa de 5 MB. Hazla más pequeña." }); return null; }
    const p = `${userId}/uploads/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-60)}`;
    const { error } = await supabaseBrowser().storage.from("nevera").upload(p, f, { contentType: f.type || "image/jpeg", upsert: false });
    if (error) { setMsg({ error: `No se pudo subir: ${error.message}` }); return null; }
    return p;
  }

  async function analyze(force = false) {
    setMsg(null);
    setDup(null);
    setItems(null);
    try {
      let p = uploadPath;
      if (!p || force === false) {
        setBusy("Subiendo la foto…");
        p = await upload();
        if (!p) return;
        setUploadPath(p);
      }
      setBusy("La IA está mirando la foto…");
      const res = await fetch("/api/nevera/analizar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: p, force }) });
      const r = (await res.json()) as { duplicate?: boolean; previousAt?: string; error?: string; scanId?: string | null; originalPath?: string | null; items?: unknown[] };
      if (r.duplicate) {
        setDup(`Ya analizaste esta misma foto el ${new Date(r.previousAt ?? Date.now()).toLocaleDateString("es-ES")}. ¿Quieres repetir el análisis?`);
        return;
      }
      if (r.error) throw new Error(r.error);
      setScanId(r.scanId ?? null);
      setOriginalPath(r.originalPath ?? null);
      setUploadPath(null);
      const list = (r.items ?? []) as Draft[];
      setItems(list);
      if (!list.length) setMsg({ error: "No he visto productos en la foto. Prueba con otra." });
    } catch (e) {
      setMsg({ error: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  function update(i: number, patch: Partial<Draft>) {
    setItems((prev) => (prev ? prev.map((x, j) => (j === i ? { ...x, ...patch, needs_confirmation: patch.needs_confirmation ?? x.needs_confirmation } : x)) : prev));
  }
  function drop(i: number) {
    setItems((prev) => (prev ? prev.filter((_, j) => j !== i) : prev));
  }

  async function save() {
    if (!items?.length) return;
    setBusy("Guardando…");
    const r = await savePantryItems({ scanId, originalPath, items, isFixed: fixed });
    setBusy(null);
    if ("error" in r && r.error) return setMsg({ error: r.error });
    setMsg({ ok: r.ok ?? "Guardado" });
    setItems(null);
    setScanId(null);
    setOriginalPath(null);
    if (file.current) file.current.value = "";
  }

  return (
    <div className="space-y-3">
      <input ref={file} type="file" accept="image/*" capture="environment" onChange={() => { setUploadPath(null); setItems(null); setDup(null); }} className="input w-full text-sm file:mr-2 file:rounded file:border-0 file:bg-panel-2 file:px-2 file:py-1 file:text-fg" />
      <button type="button" onClick={() => analyze(false)} disabled={!!busy} className="btn-primary w-full text-sm">{busy ?? "Analizar foto con IA"}</button>

      {dup && (
        <div className="rounded-lg border border-warn/40 p-3 text-sm">
          <p className="text-warn">{dup}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => analyze(true)} className="btn text-xs">Sí, repetir</button>
            <button type="button" onClick={() => setDup(null)} className="btn text-xs">No</button>
          </div>
        </div>
      )}
      {msg?.error && <p className="text-xs text-bad">{msg.error}</p>}
      {msg?.ok && <p className="text-xs text-good">{msg.ok}</p>}

      {items && items.length > 0 && (
        <div className="space-y-3 rounded-lg border border-line p-3">
          {originalPath && <img src={img(originalPath)} alt="Foto original" className="max-h-48 w-full rounded object-contain bg-panel-2" />}
          <p className="text-xs text-muted">Revisa cada producto. Los marcados en amarillo necesitan tu confirmación. Ninguna fecha se inventa: si no se lee, queda vacía.</p>
          {items.map((it, i) => (
            <div key={i} className={`space-y-2 rounded-lg border p-2.5 ${it.needs_confirmation ? "border-warn/50" : "border-line"}`}>
              <div className="flex items-start gap-2">
                {it.crop_path ? (
                  <img src={img(it.crop_path)} alt="" className="h-14 w-14 shrink-0 rounded bg-panel-2 object-cover" />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded bg-panel-2 text-[10px] text-faint">sin recorte</div>
                )}
                <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
                  <input value={it.name} onChange={(e) => update(i, { name: e.target.value })} className="input col-span-2 text-xs" placeholder="Nombre" />
                  <input value={it.brand ?? ""} onChange={(e) => update(i, { brand: e.target.value || null })} className="input text-xs" placeholder="Marca" />
                  <select value={it.category} onChange={(e) => update(i, { category: e.target.value })} className="input text-xs">
                    {CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <input type="number" step="0.5" value={it.quantity} onChange={(e) => update(i, { quantity: Number(e.target.value) })} className="input text-xs" />
                  <input value={it.unit} onChange={(e) => update(i, { unit: e.target.value })} className="input text-xs" />
                  <input type="date" value={it.expires_on ?? ""} onChange={(e) => update(i, { expires_on: e.target.value || null, date_type: e.target.value ? (it.date_type ?? "caducidad") : null })} className="input text-xs" />
                  <select value={it.date_type ?? ""} onChange={(e) => update(i, { date_type: (e.target.value || null) as Draft["date_type"] })} className="input text-xs" disabled={!it.expires_on}>
                    <option value="caducidad">Caducidad</option>
                    <option value="consumo_preferente">Consumo preferente</option>
                  </select>
                  <select value={it.storage_location} onChange={(e) => update(i, { storage_location: e.target.value as Draft["storage_location"] })} className="input col-span-2 text-xs">
                    <option value="nevera">Nevera</option>
                    <option value="congelador">Congelador</option>
                    <option value="despensa">Despensa</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-faint">
                <span>identificación {pct(it.identification_confidence)}</span>
                {it.expires_on && <span>· fecha {pct(it.date_confidence)}</span>}
                {it.storage_info && <span>· {it.storage_info}</span>}
                {it.needs_confirmation && <span className="text-warn">· revisar</span>}
                <button type="button" onClick={() => drop(i)} className="ml-auto text-bad underline">Quitar (no es un producto)</button>
              </div>
            </div>
          ))}
          <label className="flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} /> Guardar como productos fijos
          </label>
          <button type="button" onClick={save} disabled={!!busy || !items.length} className="btn-primary w-full text-sm">Guardar {items.length} productos</button>
        </div>
      )}
    </div>
  );
}
