"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { addPantryLines, adjustQuantity, attachPhoto, removePantryItem } from "@/app/nevera-actions";
import { supabaseBrowser } from "@/lib/supabase/browser";

/** Subir foto de un producto: se guarda en privado y crea el producto (luego le pones cantidad y caducidad). */
export function PhotoUpload({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const name = useRef<HTMLInputElement>(null);
  async function upload() {
    const f = file.current?.files?.[0];
    if (!f) return setMsg("Elige una foto.");
    if (f.size > 10 * 1024 * 1024) return setMsg("Máximo 10 MB.");
    setBusy(true);
    setMsg(null);
    try {
      const path = `${userId}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-60)}`;
      const { error } = await supabaseBrowser().storage.from("nevera").upload(path, f, { contentType: f.type || "image/jpeg" });
      if (error) throw new Error(error.message);
      await attachPhoto(path, name.current?.value || f.name.replace(/\.[^.]+$/, ""));
      setMsg("Foto guardada. Ahora pon cantidad y caducidad al producto.");
      if (file.current) file.current.value = "";
    } catch (e) {
      setMsg(`No se pudo subir: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <input ref={name} placeholder="Nombre del producto (ej.: Yogur natural)" className="input w-full text-sm" />
      <input ref={file} type="file" accept="image/*" capture="environment" className="input w-full text-sm file:mr-2 file:rounded file:border-0 file:bg-panel-2 file:px-2 file:py-1 file:text-fg" />
      <button type="button" onClick={upload} disabled={busy} className="btn-primary w-full text-sm">{busy ? "Subiendo…" : "Subir foto"}</button>
      {msg && <p className="text-xs text-muted">{msg}</p>}
    </div>
  );
}

/** Añadir productos pegando una línea por producto: nombre | cantidad | unidad | caducidad | precio | fijo | mínimo */
export function LinesForm() {
  const [state, action, pending] = useActionState(addPantryLines, null);
  return (
    <form action={action} className="space-y-2">
      <textarea name="lines" rows={6} placeholder={"Leche entera | 2 | l | 2026-12-01 | 1.10 | si | 2\nPollo | 1 | kg | 2026-11-27 | 6.50 | no | 1"} className="input w-full font-mono text-xs" />
      <p className="text-[11px] text-faint">Formato: nombre | cantidad | unidad | caducidad (AAAA-MM-DD o DD/MM/AAAA) | precio | fijo (si/no) | mínimo</p>
      <button className="btn-primary w-full text-sm" disabled={pending}>{pending ? "Añadiendo…" : "Añadir productos"}</button>
      {state?.error && <p className="text-xs text-bad">{state.error}</p>}
      {state?.ok && <p className="text-xs text-good">{state.ok}</p>}
    </form>
  );
}

export function QtyControls({ id, quantity, unit }: { id: number; quantity: number; unit: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" disabled={pending} onClick={() => start(() => adjustQuantity(id, -1))} className="btn px-2 py-0.5 text-xs">−</button>
      <span className="min-w-[3.5rem] text-center tabular-nums text-sm">{Number(quantity)} {unit}</span>
      <button type="button" disabled={pending} onClick={() => start(() => adjustQuantity(id, 1))} className="btn px-2 py-0.5 text-xs">+</button>
    </div>
  );
}

export function RemoveButton({ id, name }: { id: number; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => { if (confirm(`¿Borrar "${name}" de la nevera?`)) start(() => removePantryItem(id)); }} className="text-xs text-bad underline">Borrar</button>
  );
}
