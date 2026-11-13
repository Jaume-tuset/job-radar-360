"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RunButton() {
  const [state, setState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const router = useRouter();
  async function run() {
    setState("running");
    setMsg("Consultando fuentes… (puede tardar 1-3 min)");
    try {
      const res = await fetch("/api/run", { method: "POST" });
      const j = await res.json();
      setState(res.ok && j.status !== "skipped" ? "done" : "error");
      setMsg(j.message ?? j.error ?? "Sin respuesta");
      router.refresh();
    } catch (e) {
      setState("error");
      setMsg((e as Error).message);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={run} disabled={state === "running"} className="btn-primary">
        {state === "running" ? "Ejecutando…" : "Ejecutar búsqueda ahora"}
      </button>
      {msg && <span className={`text-xs ${state === "error" ? "text-bad" : state === "done" ? "text-good" : "text-muted"}`}>{msg}</span>}
    </div>
  );
}
