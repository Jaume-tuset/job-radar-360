"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { archiveRoutine, createRoutine, deleteRoutine, duplicateRoutine } from "@/app/gym-performance-actions";

export interface RoutineItem {
  id: string;
  name: string;
  version_of: string | null;
  archived: boolean;
  days: number;
  exercises: number;
  updated_at: string;
}

export function RoutineList({ routines }: { routines: RoutineItem[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [fromTemplate, setFromTemplate] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, setPending] = useState(false);

  const visible = routines.filter((r) => showArchived || !r.archived);

  async function run(p: Promise<{ ok: boolean; error?: string; message?: string; id?: string }>, goToEditor = false) {
    setPending(true);
    try {
      const r = await p;
      if (!r.ok) {
        setMsg({ error: r.error });
        return;
      }
      setMsg({ ok: r.message ?? "Hecho." });
      if (goToEditor && r.id) {
        router.push(`/vida/gym/rutinas/${r.id}`);
        return;
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <form
        className="card grid gap-3 p-5 md:grid-cols-[1fr_auto_auto] md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          run(createRoutine({ name, fromTemplate }), true);
          setName("");
        }}
      >
        <label className="text-xs text-muted">
          Nombre de la rutina
          <input className="input mt-1 w-full" required maxLength={120} placeholder="Ej.: Full Body A/B/C" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={fromTemplate} onChange={(e) => setFromTemplate(e.target.checked)} className="accent-[var(--color-accent)]" />
          Partir de la plantilla Full Body A/B/C
        </label>
        <button className="btn-primary" disabled={pending || !name.trim()}>{pending ? "Creando…" : "Crear rutina"}</button>
      </form>

      {msg?.ok && <p className="text-sm text-good" role="status">{msg.ok}</p>}
      {msg?.error && <p className="text-sm text-bad" role="alert">{msg.error}</p>}

      <div className="flex items-center justify-between text-xs text-faint">
        <span>{visible.length} rutinas</span>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="accent-[var(--color-accent)]" />
          Mostrar archivadas
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="card p-6 text-sm text-muted">Todavía no tienes rutinas. Crea una arriba: puede ser en blanco o partir de la plantilla.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visible.map((r) => (
            <li key={r.id} className={`card p-5 transition-colors ${r.archived ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <Link href={`/vida/gym/rutinas/${r.id}`} className="font-semibold hover:text-accent">{r.name}</Link>
                {r.version_of && <span className="chip">versión</span>}
                {r.archived && <span className="chip">archivada</span>}
              </div>
              <p className="mt-1 text-xs text-muted">{r.days} {r.days === 1 ? "día" : "días"} · {r.exercises} ejercicios · editada {new Date(r.updated_at).toLocaleDateString("es-ES")}</p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs">
                <Link href={`/vida/gym/rutinas/${r.id}`} className="underline">Editar</Link>
                <button type="button" className="underline" disabled={pending} onClick={() => run(duplicateRoutine(r.id), true)}>Duplicar como versión</button>
                <button type="button" className="underline" disabled={pending} onClick={() => run(archiveRoutine(r.id, !r.archived).then((x) => ({ ...x, message: r.archived ? "Rutina restaurada." : "Rutina archivada." })))}>
                  {r.archived ? "Restaurar" : "Archivar"}
                </button>
                <button
                  type="button"
                  className="text-bad underline"
                  disabled={pending}
                  onClick={() => {
                    if (confirm(`¿Borrar «${r.name}»? Tus entrenamientos pasados se conservan con su copia.`)) run(deleteRoutine(r.id));
                  }}
                >
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
