"use client";

import { useActionState } from "react";
import { signIn } from "@/app/actions";

export default function Login() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <form action={action} className="card w-full max-w-sm space-y-4 p-6">
        <div>
          <img src="/icons/logo.svg" alt="" width={44} height={44} className="mx-auto mb-2 block" /><h1 className="text-center text-lg font-semibold">JAUME-LIFE</h1>
          <p className="text-sm text-muted">Acceso privado</p>
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="password">Contraseña</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        </div>
        {state?.error && <p className="text-sm text-bad">{state.error}</p>}
        <button className="btn-primary w-full" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}
