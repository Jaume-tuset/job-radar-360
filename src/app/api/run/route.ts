import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runRadar } from "@/lib/pipeline";
import { supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Ejecución manual desde el dashboard (solo el propietario). Espera al resultado para mostrarlo. */
export async function POST() {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user || data.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const r = await runRadar("manual");
  return NextResponse.json(r, { status: r.status === "error" ? 500 : 200 });
}
