import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";
import { encryptToken, exchangeCode } from "@/lib/youtube";

/** Google devuelve aquí tras autorizar. Guarda el token cifrado y vuelve a Noticias. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const back = (result: string) => {
    const res = NextResponse.redirect(`${url.origin}/noticias?yt=${result}`);
    res.cookies.delete("yt_state");
    return res;
  };
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("yt_state")?.value) return back("error");

  try {
    const { sb, user } = await requireUser();
    if (user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return back("error");
    const refresh = await exchangeCode(code, `${url.origin}/api/youtube/callback`);
    const { error } = await sb.from("youtube_links").upsert({ user_id: user.id, refresh_token_enc: encryptToken(refresh), linked_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return back("ok");
  } catch {
    // Sin detalles en la URL: el motivo concreto puede contener datos de la cuenta.
    return back("error");
  }
}
