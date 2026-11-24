"use client";

import { useRef, useState } from "react";
import { analyzePantryPhoto, savePantryItems } from "@/app/nevera-actions";
import { supabaseBrowser } from "@/lib/supabase/browser";

type Draft = { name: string; quantity: number; unit: string; expires_on: string | null };

/** Subir foto → la IA propone productos → tú revisas y guardas. */
export function PhotoReview({ userId }: { userId: string }) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [items, setItems] = useState<Draft[] | null>(null);
  const [fixed, setFixed] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);

  async function analyze() {
    const f = file.current?.files?.[0];
    if (!f) return setMsg({ error: "Elige una foto." });
    if (f.size > 10 * 1024 * 1024) return setMsg({ error: "Máximo 10 MB." });
    setMsg(null);
    setItems(null);
    try {
      setBusy("Subiendo la foto…");
      const p = `${userId}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-60)}`;
      const { error } = await supabaseBrowser().storage.from("nevera").upload(p, f, { contentType: f.type || "image/jpeg" });
      if (error) throw new Error(error.message);
      setPath(p);
      setBusy("La IA está mirando la foto…");
      const r = await analyzePantryPhoto(p);
      if ("error" in r && r.error) throw new Error(r.error);
      setItems((r.items ?? []) as Draft[]);
      if (!(r.items ?? []).length) setMsg({ error: "No he visto productos en la foto. Prueba con otra." });
    } catch (e) {
      setMsg({ error: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  function update(i: number, patch: Partial<Draft>) {
    setItems((prev) => (prev ? prev.map((x, j) => (j === i ? { ...x, ...patch } : x)) : prev));
  }

  async function save() {
    if (!items?.length) return;
    setBusy("Guardando…");
    const r = await savePantryItems(items.map((i) => ({ ...i, path: path ?? undefined })), fixed);
    setBusy(null);
    if ("error" in r && r.error) setMsg({ error: r.error });
    else {
      setMsg({ ok: r.ok ?? "Guardado" });
      setItems(null);
      setPath(null);
      if (file.current) file.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <input ref={file} type="file" accept="image/*" capture="environment" className="input w-full text-sm file:mr-2 file:rounded file:border-0 file:bg-panel-2 file:px-2 file:py-1 file:text-fg" />
      <button type="button" onClick={analyze} disabled={!!busy} className="btn-primary w-full text-sm">{busy ?? "Analizar foto con IA"}</button>
      {msg?.error && <p className="text-xs text-bad">{msg.error}</p>}
      {msg?.ok && <p className="text-xs text-good">{msg.ok}</p>}

      {items && items.length > 0 && (
        <div className="space-y-2 rounded-lg border border-line p-3">
          <p className="text-xs text-muted">Revisa antes de guardar. Corrige lo que no cuadre.</p>
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_4rem_4.5rem] gap-1.5">
              <input value={it.name} onChange={(e) => update(i, { name: e.target.value })} className="input text-xs" />
              <input type="number" step="0.5" value={it.quantity} onChange={(e) => update(i, { quantity: Number(e.target.value) })} className="input text-xs" />
              <input type="date" value={it.expires_on ?? ""} onChange={(e) => update(i, { expires_on: e.target.value || null })} className="input text-xs" />
            </div>
          ))}
          <label className="flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} /> Guardar como producto fijo
          </label>
          <button type="button" onClick={save} disabled={!!busy} className="btn-primary w-full text-sm">Guardar {items.length} productos</button>
        </div>
      )}
    </div>
  );
}
