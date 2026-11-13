"use client";

import { useState, useTransition } from "react";
import { saveNotes } from "@/app/actions";

export function NotesForm({ offerId, notes, nextStep, nextStepAt }: { offerId: string; notes: string; nextStep: string; nextStepAt: string }) {
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  return (
    <form
      action={(fd) =>
        start(async () => {
          await saveNotes(offerId, String(fd.get("notes") ?? ""), String(fd.get("nextStep") ?? ""), String(fd.get("nextStepAt") ?? ""));
          setSaved(true);
        })
      }
      className="space-y-2"
    >
      <label className="label" htmlFor="notes">Notas</label>
      <textarea id="notes" name="notes" defaultValue={notes} rows={4} className="input" placeholder="Contacto, impresiones, salario hablado…" />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="nextStep">Próximo paso</label>
          <input id="nextStep" name="nextStep" defaultValue={nextStep} className="input" placeholder="Llamar a RRHH…" />
        </div>
        <div>
          <label className="label" htmlFor="nextStepAt">Fecha</label>
          <input id="nextStepAt" name="nextStepAt" type="datetime-local" defaultValue={nextStepAt} className="input" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button>
        {saved && !pending && <span className="text-xs text-good">Guardado</span>}
      </div>
    </form>
  );
}
