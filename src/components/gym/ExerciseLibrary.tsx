"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { archiveExercise, setFavorite } from "@/app/gym-performance-actions";
import { EQUIPMENT, EQUIPMENT_LABEL, MUSCLES, MUSCLE_LABEL } from "@/lib/gym/catalog";
import { ExerciseForm, emptyExercise, type ExerciseFormValue } from "./ExerciseForm";

export interface ExerciseItem {
  id: string;
  name: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  instructions: string | null;
  technical_notes: string | null;
  video_url: string | null;
  default_rest_seconds: number | null;
  default_rep_min: number | null;
  default_rep_max: number | null;
  user_id: string | null;
}

export function ExerciseLibrary({ exercises, favoriteIds }: { exercises: ExerciseItem[]; favoriteIds: string[] }) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");
  const [onlyFav, setOnlyFav] = useState(false);
  const [favs, setFavs] = useState(() => new Set(favoriteIds));
  const [editing, setEditing] = useState<ExerciseFormValue | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return exercises
      .filter((e) => !term || e.name.toLowerCase().includes(term))
      .filter((e) => !muscle || e.primary_muscle === muscle || e.secondary_muscles.includes(muscle))
      .filter((e) => !equipment || e.equipment === equipment)
      .filter((e) => !onlyFav || favs.has(e.id))
      .sort((a, b) => Number(favs.has(b.id)) - Number(favs.has(a.id)) || a.name.localeCompare(b.name, "es"));
  }, [exercises, q, muscle, equipment, onlyFav, favs]);

  function toggleFav(id: string) {
    const on = !favs.has(id);
    setFavs((cur) => {
      const s = new Set(cur);
      if (on) s.add(id);
      else s.delete(id);
      return s;
    });
    start(async () => {
      const r = await setFavorite(id, on);
      if (!r.ok) {
        setMsg({ error: r.error });
        setFavs((cur) => {
          const s = new Set(cur);
          if (on) s.delete(id);
          else s.add(id);
          return s;
        });
      }
    });
  }

  function edit(e: ExerciseItem) {
    setEditing({
      id: e.id,
      name: e.name,
      primaryMuscle: e.primary_muscle,
      secondaryMuscles: e.secondary_muscles,
      equipment: e.equipment,
      instructions: e.instructions ?? "",
      technicalNotes: e.technical_notes ?? "",
      videoUrl: e.video_url ?? "",
      defaultRestSeconds: String(e.default_rest_seconds ?? ""),
      defaultRepMin: String(e.default_rep_min ?? ""),
      defaultRepMax: String(e.default_rep_max ?? ""),
    });
  }

  function archive(e: ExerciseItem) {
    if (!confirm(`¿Archivar «${e.name}»? Dejará de aparecer en la biblioteca, pero tu historial no se borra.`)) return;
    start(async () => {
      const r = await archiveExercise(e.id);
      setMsg(r.ok ? { ok: r.message } : { error: r.error });
      if (r.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input className="input min-w-0 flex-1" placeholder="Buscar ejercicio" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar ejercicio" />
        <select className="input w-auto" value={muscle} onChange={(e) => setMuscle(e.target.value)} aria-label="Filtrar por músculo">
          <option value="">Todos los músculos</option>
          {MUSCLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select className="input w-auto" value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label="Filtrar por equipamiento">
          <option value="">Todo el equipamiento</option>
          {EQUIPMENT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} className="accent-[var(--color-accent)]" />
          Solo favoritos
        </label>
        <button type="button" className="btn-primary" onClick={() => setEditing(emptyExercise)}>Nuevo ejercicio</button>
      </div>

      {msg?.ok && <p className="text-sm text-good" role="status">{msg.ok}</p>}
      {msg?.error && <p className="text-sm text-bad" role="alert">{msg.error}</p>}

      {editing && (
        <ExerciseForm
          initial={editing}
          onCancel={() => setEditing(null)}
          onDone={(m) => {
            setEditing(null);
            setMsg({ ok: m });
            router.refresh();
          }}
        />
      )}

      <p className="text-xs text-faint">{list.length} de {exercises.length} ejercicios</p>

      {list.length === 0 ? (
        <p className="card p-6 text-sm text-muted">No hay ejercicios con esos filtros. Crea uno nuevo si no está en la biblioteca.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((e) => {
            const open = openId === e.id;
            const custom = e.user_id != null;
            return (
              <li key={e.id} className="card p-4 transition-colors">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleFav(e.id)}
                    aria-pressed={favs.has(e.id)}
                    aria-label={favs.has(e.id) ? `Quitar ${e.name} de favoritos` : `Marcar ${e.name} como favorito`}
                    className={`mt-0.5 text-lg leading-none transition-transform active:scale-90 ${favs.has(e.id) ? "text-warn" : "text-faint hover:text-muted"}`}
                    disabled={pending}
                  >
                    {favs.has(e.id) ? "★" : "☆"}
                  </button>
                  <div className="min-w-0 flex-1">
                    <button type="button" className="text-left font-medium hover:text-accent" onClick={() => setOpenId(open ? null : e.id)} aria-expanded={open}>
                      {e.name}
                    </button>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      <span className="chip">{MUSCLE_LABEL[e.primary_muscle as keyof typeof MUSCLE_LABEL] ?? e.primary_muscle}</span>
                      <span className="chip">{EQUIPMENT_LABEL[e.equipment as keyof typeof EQUIPMENT_LABEL] ?? e.equipment}</span>
                      {custom && <span className="chip text-accent">Personalizado</span>}
                    </div>
                    {e.secondary_muscles.length > 0 && (
                      <p className="mt-1 text-xs text-faint">Secundarios: {e.secondary_muscles.map((m) => MUSCLE_LABEL[m as keyof typeof MUSCLE_LABEL] ?? m).join(", ")}</p>
                    )}
                    <p className="mt-1 text-xs text-muted">
                      {e.default_rep_min && e.default_rep_max ? `${e.default_rep_min}–${e.default_rep_max} reps` : "Sin rango de reps"}
                      {e.default_rest_seconds != null ? ` · descanso ${e.default_rest_seconds} s` : ""}
                    </p>
                    {open && (
                      <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
                        {e.instructions && <p className="whitespace-pre-line text-muted">{e.instructions}</p>}
                        {e.technical_notes && <p className="text-xs text-faint">Técnica: {e.technical_notes}</p>}
                        <Link href={`/vida/gym/estadisticas?ejercicio=${encodeURIComponent(e.name)}`} className="text-xs text-accent underline">Historial y estadísticas de este ejercicio</Link>
                        {e.video_url && <a href={e.video_url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent underline">Ver vídeo demostrativo ↗</a>}
                        {!e.instructions && !e.technical_notes && !e.video_url && <p className="text-xs text-faint">Sin instrucciones todavía.</p>}
                        {custom && (
                          <div className="flex gap-3 pt-1">
                            <button type="button" className="text-xs underline" onClick={() => edit(e)}>Editar</button>
                            <button type="button" className="text-xs text-bad underline" onClick={() => archive(e)} disabled={pending}>Archivar</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
