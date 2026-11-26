"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { startSession } from "@/app/gym-session-actions";

export function StartWorkout({ dayOptions }: { dayOptions: { id: string; label: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(routineDayId: string | null) {
    setBusy(routineDayId ?? "libre");
    setError(null);
    const r = await startSession({ routineDayId });
    if (!r.ok) {
      setError(r.error);
      setBusy(null);
      return;
    }
    router.push(`/vida/gym/entrenar/${r.id}`);
  }

  return (
    <section className="space-y-4">
      {dayOptions.length === 0 ? (
        <p className="card p-5 text-sm text-muted">No tienes días de rutina. Crea una en <a href="/vida/gym/rutinas" className="underline">Mis rutinas</a> o empieza un entrenamiento libre.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {dayOptions.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => go(d.id)}
                className="card flex w-full items-center justify-between gap-3 p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:bg-panel-2 active:scale-[0.99] disabled:opacity-60"
              >
                <span className="font-medium">{d.label}</span>
                <span className="text-sm text-accent">{busy === d.id ? "Empezando…" : "Empezar →"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" disabled={busy !== null} onClick={() => go(null)} className="btn w-full py-3">
        {busy === "libre" ? "Empezando…" : "Entrenamiento libre"}
      </button>
      {error && <p className="text-sm text-bad" role="alert">{error}</p>}
    </section>
  );
}
