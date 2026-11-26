import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";
import { googleAuthUrl } from "@/lib/youtube";

/** Inicia la conexión con YouTube: redirige a Google pidiendo solo lectura de suscripciones. */
export async function GET(req: NextRequest) {
  const { user } = await requireUser();
  if (user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  const origin = new URL(req.url).origin;
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(googleAuthUrl(`${origin}/api/youtube/callback`, state));
  // El estado vuelve de Google y se compara con esta cookie: evita que otra web conecte tu cuenta.
  res.cookies.set("yt_state", state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https"), maxAge: 600, path: "/" });
  return res;
}
