"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Vuelve a cargar los datos de la página sin recargar el navegador. */
export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" onClick={() => start(() => router.refresh())} disabled={pending} className="btn">
      {pending ? "Actualizando…" : "↻ Actualizar"}
    </button>
  );
}
