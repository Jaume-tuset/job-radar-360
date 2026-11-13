"use client";

import { useTransition } from "react";
import { setOfferStatus, toggleFavorite } from "@/app/actions";

const OPTIONS = [
  ["pendiente", "Pendiente"],
  ["favorita", "Favorita"],
  ["enviada", "Candidatura enviada"],
  ["entrevista", "Entrevista"],
  ["rechazada", "Rechazada"],
  ["descartada", "Descartada"],
  ["contratado", "Contratado"],
] as const;

export function FavButton({ offerId, favorite }: { offerId: string; favorite: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      aria-label={favorite ? "Quitar de favoritas" : "Marcar como favorita"}
      disabled={pending}
      onClick={() => start(() => toggleFavorite(offerId, !favorite))}
      className={`grid h-8 w-8 place-items-center rounded-lg border transition ${favorite ? "border-warn/50 bg-warn/10 text-warn" : "border-line-2 text-faint hover:text-warn"}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
        <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
      </svg>
    </button>
  );
}

export function StatusSelect({ offerId, status }: { offerId: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Estado de la candidatura"
      disabled={pending}
      value={status}
      onChange={(e) => start(() => setOfferStatus(offerId, e.target.value as (typeof OPTIONS)[number][0]))}
      className="rounded-lg border border-line-2 bg-bg px-2 py-1 text-xs text-fg outline-none focus:border-accent"
    >
      {OPTIONS.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}
