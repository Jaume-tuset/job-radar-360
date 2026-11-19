import { toggleStep } from "@/app/goal-actions";

export type StepRow = { id: number; position: number; title: string; explanation: string | null; done: boolean; done_at: string | null };

/** Pasos con casilla: el primero sin marcar es "por donde te has quedado". */
export function StepList({ steps }: { steps: StepRow[] }) {
  const current = steps.find((s) => !s.done);
  return (
    <ol className="space-y-2">
      {steps.map((s) => (
        <li key={s.id} className={`flex gap-3 rounded-lg border p-3 ${s.id === current?.id ? "border-accent/60 bg-accent/5" : "border-line"}`}>
          <form action={toggleStep.bind(null, s.id, !s.done)}>
            <button aria-label={s.done ? "Desmarcar paso" : "Marcar paso como hecho"} className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${s.done ? "border-good bg-good/20 text-good" : "border-line-2 text-transparent hover:border-accent"}`}>
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg>
            </button>
          </form>
          <div className="min-w-0 flex-1">
            <div className={`text-sm font-medium ${s.done ? "text-faint line-through" : ""}`}>
              {s.position}. {s.title}
              {s.id === current?.id && <span className="ml-2 chip text-accent">por aquí</span>}
            </div>
            {s.explanation && <div className="mt-0.5 text-sm text-muted">{s.explanation}</div>}
            {s.done_at && <div className="mt-1 text-xs text-faint">Hecho el {new Date(s.done_at).toLocaleDateString("es-ES")}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
