import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

/** Diagnóstico temporal: lista los modelos de Gemini que admiten generar contenido (solo propietario). */
export async function GET() {
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user || auth.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "sin clave" }, { status: 500 });
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
  const j = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[]; error?: unknown };
  const names = (j.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace("models/", ""));
  return NextResponse.json({ status: res.status, names, error: j.error ?? null });
}
