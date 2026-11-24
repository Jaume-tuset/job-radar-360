import { NextResponse } from "next/server";
import { analyzePantryPhoto } from "@/app/nevera-actions";

// El análisis con IA puede tardar más que el límite por defecto del servidor.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { path?: unknown; force?: unknown } | null;
  if (!body || typeof body.path !== "string") return NextResponse.json({ error: "Petición no válida" }, { status: 400 });
  const r = await analyzePantryPhoto(body.path, body.force === true);
  return NextResponse.json(r);
}
