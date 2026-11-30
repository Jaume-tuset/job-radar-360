"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { refreshNews } from "./actions";

/** Pide feeds nuevos (salta la caché de 15 min) y vuelve a pintar la página. */
export function RefreshNewsButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => { await refreshNews(); router.refresh(); })} className="btn">
      {pending ? "Actualizando…" : "↻ Actualizar"}
    </button>
  );
}
