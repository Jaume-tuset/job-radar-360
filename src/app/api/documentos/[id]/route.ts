import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

/** Abre un documento propio mediante una URL firmada de 60 s (el bucket es privado). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user || auth.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { data: doc } = await sb.from("documents").select("file_path, file_name").eq("id", id).maybeSingle();
  if (!doc) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { data, error } = await sb.storage.from("documentos").createSignedUrl(doc.file_path, 60, { download: false });
  if (error || !data) return NextResponse.json({ error: "no disponible" }, { status: 500 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
