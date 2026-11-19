import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

/** Abre un archivo de salud propio con un enlace firmado de 60 segundos (el bucket es privado). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user || auth.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { data: rec } = await sb.from("health_records").select("file_path").eq("id", id).maybeSingle();
  if (!rec) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { data, error } = await sb.storage.from("salud").createSignedUrl(rec.file_path, 60);
  if (error || !data) return NextResponse.json({ error: "no disponible" }, { status: 500 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
