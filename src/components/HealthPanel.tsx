"use client";

import { useRef, useState, useTransition } from "react";
import { deleteHealthFile, registerHealthFile } from "@/app/health-actions";
import { supabaseBrowser } from "@/lib/supabase/browser";

export interface HealthRow { id: string; kind: string; title: string; event_date: string | null; file_name: string; mime_type: string | null; size_bytes: number; notes: string | null; created_at: string }

const KINDS: [string, string][] = [
  ["analitica", "Analíticas"],
  ["revision", "Revisiones"],
  ["lesion", "Lesiones y fracturas"],
  ["imagen", "Imágenes (radiografías, ecografías)"],
  ["otro", "Otros"],
];
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const safe = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);

export function HealthPanel({ userId, rows }: { userId: string; rows: HealthRow[] }) {
  const [kind, setKind] = useState("analitica");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const file = fileRef.current?.files?.[0];
    if (!file) return setMsg({ error: "Elige un archivo." });
    if (file.size > 20 * 1024 * 1024) return setMsg({ error: "Máximo 20 MB por archivo." });
    setBusy(true);
    setMsg(null);
    try {
      const path = `${userId}/${kind}/${Date.now()}-${safe(file.name)}`;
      const { error } = await supabaseBrowser().storage.from("salud").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
      if (error) throw new Error(error.message);
      await registerHealthFile({
        kind: kind as HealthRow["kind"] extends string ? "analitica" | "revision" | "lesion" | "imagen" | "otro" : never,
        title: String(f.get("title") || file.name.replace(/\.[^.]+$/, "")),
        eventDate: String(f.get("eventDate") || "") || undefined,
        path,
        fileName: file.name,
        mime: file.type || undefined,
        size: file.size,
        notes: String(f.get("notes") || "") || undefined,
      });
      setMsg({ ok: "Archivo guardado en privado." });
      (e.currentTarget as HTMLFormElement).reset();
      setKind("analitica");
    } catch (err) {
      setMsg({ error: `No se pudo subir: ${(err as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={upload} className="card grid gap-3 p-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <h2 className="text-sm font-semibold">Subir archivo</h2>
          <p className="text-xs text-muted">Cualquier formato (PDF, Word, Excel, foto, imagen…), hasta 20 MB. Solo tú puedes abrirlos, mediante enlaces temporales.</p>
        </div>
        <div>
          <label className="label">Tipo</label>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="input w-full">
            {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Título</label>
          <input name="title" maxLength={160} placeholder="Ej.: Analítica completa de sangre" className="input w-full" />
        </div>
        <div>
          <label className="label">Fecha del examen o suceso</label>
          <input name="eventDate" type="date" className="input w-full" />
        </div>
        <div>
          <label className="label">Archivo</label>
          <input ref={fileRef} type="file" required className="input w-full file:mr-2 file:rounded file:border-0 file:bg-panel-2 file:px-2 file:py-1 file:text-fg" />
        </div>
        <div className="md:col-span-2">
          <label className="label">Notas (opcional)</label>
          <textarea name="notes" rows={2} maxLength={1000} className="input w-full" placeholder="Médico, motivo, si hay algo que quieras recordar" />
        </div>
        <div className="flex items-center gap-3 md:col-span-2">
          <button className="btn-primary" disabled={busy}>{busy ? "Subiendo…" : "Subir archivo"}</button>
          {msg?.error && <span className="text-sm text-bad">{msg.error}</span>}
          {msg?.ok && <span className="text-sm text-good">{msg.ok}</span>}
        </div>
      </form>

      {KINDS.map(([k, label]) => {
        const list = rows.filter((r) => r.kind === k);
        return (
          <section key={k} className="card p-5">
            <h2 className="mb-2 text-sm font-semibold">{label} <span className="text-faint">({list.length})</span></h2>
            {list.length === 0 ? (
              <p className="text-xs text-faint">Ninguno todavía.</p>
            ) : (
              <ul className="divide-y divide-line">
                {list.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                    <a href={`/api/salud/${r.id}`} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-medium hover:text-accent">{r.title}</a>
                    <span className="text-xs text-faint">{r.event_date ? new Date(r.event_date).toLocaleDateString("es-ES") : new Date(r.created_at).toLocaleDateString("es-ES")} · {kb(r.size_bytes)}</span>
                    <button
                      type="button"
                      className="text-xs text-bad underline"
                      onClick={() => { if (confirm(`¿Borrar "${r.title}"? No se puede deshacer.`)) start(() => deleteHealthFile(r.id)); }}
                    >
                      Borrar
                    </button>
                    {r.notes && <div className="w-full text-xs text-muted">{r.notes}</div>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
