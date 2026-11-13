"use client";

import { useState } from "react";
import { savePushSubscription } from "@/app/actions";

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushToggle({ vapidKey }: { vapidKey: string | null }) {
  const [msg, setMsg] = useState("");
  if (!vapidKey) return null;
  async function enable() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setMsg("Este navegador no admite push (en iOS: instala la app en la pantalla de inicio).");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setMsg("Permiso denegado");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(vapidKey!) });
      const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      await savePushSubscription(j, navigator.userAgent);
      setMsg("Push activado en este dispositivo");
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  return (
    <div className="flex items-center gap-2">
      <button onClick={enable} className="btn">Activar push aquí</button>
      {msg && <span className="text-xs text-muted">{msg}</span>}
    </div>
  );
}
