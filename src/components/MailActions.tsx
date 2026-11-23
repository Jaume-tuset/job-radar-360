"use client";

import { useActionState, useState, useTransition } from "react";
import { sendMailAction, trashMailAction } from "@/app/mail-actions";

/** Responder: abre el redactor con el destinatario y el asunto rellenados. Nada se envía hasta que pulsas Enviar. */
export function ReplyButton({ to, subject, messageId }: { to: string; subject: string; messageId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(sendMailAction, null);
  return (
    <div className="w-full">
      <button type="button" onClick={() => setOpen(!open)} className="btn text-xs">{open ? "Cerrar" : "Responder"}</button>
      {open && (
        <form action={action} className="mt-3 space-y-2 rounded-lg border border-line bg-panel-2/40 p-3">
          <input type="hidden" name="inReplyTo" value={messageId} />
          <input name="to" defaultValue={to} className="input w-full text-sm" required />
          <input name="subject" defaultValue={subject.startsWith("Re:") ? subject : `Re: ${subject}`} className="input w-full text-sm" required />
          <textarea name="text" rows={5} required placeholder="Escribe tu respuesta" className="input w-full text-sm" />
          <div className="flex items-center gap-3">
            <button className="btn-primary text-xs" disabled={pending}>{pending ? "Enviando…" : "Enviar"}</button>
            {state?.error && <span className="text-xs text-bad">{state.error}</span>}
            {state?.ok && <span className="text-xs text-good">{state.ok}</span>}
          </div>
        </form>
      )}
    </div>
  );
}

/** Borrar: manda el correo a la papelera tras confirmar. */
export function TrashButton({ uid, subject }: { uid: number; subject: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => { if (confirm(`¿Mover a la papelera "${subject}"?`)) start(() => trashMailAction(uid)); }}
      className="text-xs text-bad underline"
    >
      {pending ? "Borrando…" : "Borrar"}
    </button>
  );
}
