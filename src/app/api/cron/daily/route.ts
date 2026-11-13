import { after, NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { madridNow, runRadar } from "@/lib/pipeline";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(req: NextRequest) {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env.cronSecret()}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Llamado por pg_cron (Supabase) a las 13:00 y 14:00 UTC → solo actúa cuando en Madrid son las 15:xx (horario de verano/invierno).
 * kind=retry: reintento si hoy no hay ejecución correcta. force=1: ejecución inmediata (pruebas).
 */
export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const kind = req.nextUrl.searchParams.get("kind") ?? "cron";
  const force = req.nextUrl.searchParams.get("force") === "1";
  const m = madridNow();

  if (!force && kind === "cron" && m.hour !== 15) {
    return NextResponse.json({ skipped: true, reason: `En Madrid son las ${m.hour}:${String(m.minute).padStart(2, "0")}; la ejecución es a las 15:00` });
  }
  if (!force && kind === "retry") {
    if (m.hour < 15 || m.hour > 17) return NextResponse.json({ skipped: true, reason: "Fuera de la ventana de reintento" });
    // Medianoche de Madrid (UTC+1/+2) → se toma UTC-2 h para cubrir ambos horarios.
    const startOfDay = new Date(Date.parse(`${m.date}T00:00:00Z`) - 2 * 3600_000).toISOString();
    const { data } = await supabaseAdmin().from("runs").select("id").in("status", ["ok", "partial", "running"]).gte("started_at", startOfDay).limit(1);
    if (data?.length) return NextResponse.json({ skipped: true, reason: "La ejecución de hoy ya existe" });
  }

  // Se responde enseguida (pg_net espera 5 s) y el trabajo sigue en segundo plano dentro de maxDuration.
  after(async () => {
    const r = await runRadar(kind === "retry" ? "retry" : "cron");
    console.log("[radar]", JSON.stringify(r));
  });
  return NextResponse.json({ accepted: true, madrid: m });
}

export const GET = POST;
