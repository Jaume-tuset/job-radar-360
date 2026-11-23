"use client";

import { useState, useTransition } from "react";
import { setOfferStatus } from "@/app/actions";

export interface ApplyData {
  offerId: string;
  offerUrl: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  headline: string;
  letter: string;
  cvHref: string;
}

function CopyField({ label, value, multi }: { label: string; value: string; multi?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-faint">{label}</span>
        <button type="button" disabled={!value} onClick={() => { navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="text-xs text-accent disabled:text-faint">
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
      {multi ? (
        <textarea readOnly value={value || "—"} rows={8} className="input w-full text-xs" />
      ) : (
        <div className="rounded-lg border border-line bg-panel-2/40 px-2.5 py-1.5 text-sm">{value || <span className="text-faint">Sin dato: complétalo en Mi CV</span>}</div>
      )}
    </div>
  );
}

/** Preparación de la candidatura: tus datos y la carta listos para copiar. Enviar lo haces tú en la web de la oferta. */
export function ApplyPrep({ d, alreadySent }: { d: ApplyData; alreadySent: boolean }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(alreadySent);
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">Copia cada campo en el formulario de la oferta. No se envía nada automáticamente: el envío lo haces tú.</p>
      <CopyField label="Nombre completo" value={d.name} />
      <CopyField label="Email" value={d.email} />
      <CopyField label="Teléfono" value={d.phone} />
      <CopyField label="Ciudad" value={d.city} />
      <CopyField label="Titular" value={d.headline} />
      <CopyField label="Carta de presentación (generada con tu CV)" value={d.letter} multi />
      <div className="flex flex-wrap gap-2 pt-1">
        <a href={d.offerUrl} target="_blank" rel="noopener" className="btn">Abrir oferta original ↗</a>
        <a href={d.cvHref} target="_blank" rel="noopener" className="btn">Ver mi CV (imprimir o PDF)</a>
      </div>
      <div className="border-t border-line pt-3">
        {done ? (
          <span className="text-sm text-good">Candidatura marcada como enviada.</span>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => { await setOfferStatus(d.offerId, "enviada"); setDone(true); })}
            className="btn-primary w-full"
          >
            {pending ? "Guardando…" : "Ya la he enviado: marcar como enviada"}
          </button>
        )}
      </div>
    </div>
  );
}
