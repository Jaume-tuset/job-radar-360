"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

const key = (panel: string) => `jr360:lastSeen:${panel}`;

/**
 * Barra de actualización del panel: avisa de las ofertas nuevas desde tu última visita a este panel
 * y permite refrescar. La marca de "vista" se guarda en este navegador (localStorage).
 */
export function RefreshBar({ panel, detectedAt, lastRunAt, lastRunStatus }: { panel: string; detectedAt: string[]; lastRunAt: string | null; lastRunStatus: string | null }) {
  const router = useRouter();
  const [seenAt, setSeenAt] = useState<number | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    try {
      const v = localStorage.getItem(key(panel));
      setSeenAt(v ? Number(v) : 0);
    } catch {
      setSeenAt(0);
    }
  }, [panel]);

  const fresh = seenAt == null ? 0 : detectedAt.filter((d) => new Date(d).getTime() > seenAt).length;
  const markSeen = () => {
    const now = Date.now();
    try {
      localStorage.setItem(key(panel), String(now));
    } catch {
      /* sin almacenamiento: solo se refresca */
    }
    setSeenAt(now);
  };

  const update = () => {
    markSeen();
    start(() => router.refresh());
  };

  const runLabel = lastRunAt
    ? `Última búsqueda: ${new Date(lastRunAt).toLocaleString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" })}${lastRunStatus && lastRunStatus !== "ok" ? ` (${lastRunStatus})` : ""}`
    : "Sin búsquedas todavía";

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel px-3 py-2 text-sm">
      {fresh > 0 ? (
        <span className="chip border-accent/40 font-medium text-accent">{fresh} oferta{fresh === 1 ? "" : "s"} nueva{fresh === 1 ? "" : "s"} desde tu última visita</span>
      ) : (
        <span className="text-muted">Sin novedades desde tu última visita</span>
      )}
      <span className="text-xs text-faint">{runLabel}</span>
      <button type="button" onClick={update} disabled={pending} className="btn ml-auto">
        {pending ? "Actualizando…" : "Actualizar"}
      </button>
      {fresh > 0 && (
        <button type="button" onClick={markSeen} className="text-xs text-accent underline">
          Marcar como vistas
        </button>
      )}
    </div>
  );
}
