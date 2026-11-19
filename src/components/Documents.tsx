"use client";

import { useRef, useState, useTransition } from "react";
import { deleteDocument, registerDocument, setPrimaryDocument } from "@/app/documents-actions";
import { supabaseBrowser } from "@/lib/supabase/browser";

export interface DocRow {
  id: string;
  kind: string;
  title: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number;
  is_primary: boolean;
  created_at: string;
  notes: string | null;
}

const KINDS: [string, string][] = [
  ["cv", "Currículums"],
  ["carta", "Cartas de presentación / recomendación"],
  ["certificado", "Certificados y títulos"],
  ["otro", "Otros"],
];
const ACCEPT = ".pdf,.doc,.docx,.odt,.png,.jpg,.jpeg,.webp";
const MAX = 10 * 1024 * 1024;

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const safeName = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);

export function DocumentsPanel({ userId, docs }: { userId: string; docs: DocRow[] }) {
  const [preview, setPreview] = useState<DocRow | null>(null);
  const [kind, setKind] = useState("cv");
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return setMsg({ error: "Elige un archivo." });
    if (file.size > MAX) return setMsg({ error: "Máximo 10 MB por archivo." });
    setBusy(true);
    setMsg(null);
    try {
      const path = `${userId}/${kind}/${Date.now()}-${safeName(file.name)}`;
      const sb = supabaseBrowser();
      const { error } = await sb.storage.from("documentos").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
      if (error) throw new Error(error.message);
      await registerDocument({ kind, title: title.trim() || file.name.replace(/\.[^.]+$/, ""), path, fileName: file.name, mime: file.type, size: file.size });
      setMsg({ ok: "Documento guardado." });
      setTitle("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setMsg({ error: `No se pudo subir: ${(err as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5 lg:col-span-2">
      <h2 className="mb-1 text-sm font-semibold">Mis documentos</h2>
      <p className="mb-3 text-xs text-muted">CV, cartas y certificados para tener a mano al presentar candidaturas. Se guardan en un almacenamiento privado: solo tú puedes abrirlos, mediante enlaces temporales. PDF, Word, ODT o imagen, hasta 10 MB.</p>
      <form onSubmit={upload} className="grid gap-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,1.6fr)_auto]">
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="input" aria-label="Tipo de documento">
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título (opcional)" maxLength={120} className="input" />
        <input ref={fileRef} type="file" accept={ACCEPT} className="input file:mr-2 file:rounded file:border-0 file:bg-panel-2 file:px-2 file:py-1 file:text-fg" />
        <button className="btn-primary" disabled={busy}>{busy ? "Subiendo…" : "Subir"}</button>
      </form>
      {msg && <p className={`mt-2 text-sm ${msg.error ? "text-bad" : "text-good"}`}>{msg.error ?? msg.ok}</p>}

      {preview && (
        <div className="mt-4 rounded-lg border border-line p-2">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm">
            <span className="truncate font-medium">{preview.title}</span>
            <button type="button" className="btn text-xs" onClick={() => setPreview(null)}>Cerrar vista previa</button>
          </div>
          {preview.mime_type?.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/documentos/${preview.id}`} alt={preview.title} className="mx-auto max-h-[75vh] rounded" />
          ) : preview.mime_type === "application/pdf" ? (
            <iframe src={`/api/documentos/${preview.id}`} title={preview.title} className="h-[75vh] w-full rounded bg-white" />
          ) : (
            <p className="p-4 text-sm text-muted">Este formato (Word/ODT) no se puede previsualizar aquí. Pulsa <b>Abrir</b> para descargarlo.</p>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {KINDS.map(([k, label]) => {
          const list = docs.filter((d) => d.kind === k);
          return (
            <div key={k}>
              <h3 className="mb-1.5 text-xs font-semibold text-muted">{label} ({list.length})</h3>
              {list.length === 0 ? (
                <p className="text-xs text-faint">Ninguno todavía.</p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {list.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-2 p-2.5 text-sm">
                      <button type="button" onClick={() => setPreview(preview?.id === d.id ? null : d)} className="min-w-0 flex-1 truncate text-left font-medium hover:text-accent">
                        {d.title}
                      </button>
                      <a href={`/api/documentos/${d.id}`} target="_blank" rel="noopener noreferrer" className="text-xs text-accent underline">Abrir ↗</a>
                      {d.is_primary && <span className="chip text-good">principal</span>}
                      <span className="text-xs text-faint">{kb(d.size_bytes)} · {new Date(d.created_at).toLocaleDateString("es-ES")}</span>
                      {!d.is_primary && (k === "cv" || k === "carta") && (
                        <button type="button" className="btn" disabled={pending} onClick={() => start(() => setPrimaryDocument(d.id))}>Marcar principal</button>
                      )}
                      <button
                        type="button"
                        className="btn"
                        disabled={pending}
                        onClick={() => {
                          if (confirm(`¿Borrar "${d.title}"? No se puede deshacer.`)) start(() => deleteDocument(d.id));
                        }}
                      >
                        Borrar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
