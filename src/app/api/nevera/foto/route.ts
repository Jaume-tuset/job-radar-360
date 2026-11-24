import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

/** Muestra una foto privada de la nevera con un enlace firmado de 60 segundos (solo el propietario). */
export async function GET(req: Request) {
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user || auth.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!path.startsWith(`${auth.user.id}/`) || path.includes("..")) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { data, error } = await sb.storage.from("nevera").createSignedUrl(path, 60);
  if (error || !data) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
