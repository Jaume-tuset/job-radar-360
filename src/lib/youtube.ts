import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** Cifrado AES-256-GCM del token de actualización. La clave llega en TOKEN_ENCRYPTION_KEY (32 bytes en base64). */
function key(): Buffer {
  const k = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("Falta TOKEN_ENCRYPTION_KEY (32 bytes en base64).");
  return k;
}

export function encryptToken(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decryptToken(data: string): string {
  const [iv, tag, enc] = data.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

const SCOPE = "https://www.googleapis.com/auth/youtube.readonly";

export function googleAuthUrl(redirectUri: string, state: string): string {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent", // fuerza refresh_token aunque ya hubiera autorización previa
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(body: Record<string, string>): Promise<{ access_token: string; refresh_token?: string }> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", ...body }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Google rechazó la petición (${res.status}). Revisa las credenciales y la URL de redirección.`);
  return res.json();
}

export async function exchangeCode(code: string, redirectUri: string): Promise<string> {
  const t = await tokenRequest({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
  if (!t.refresh_token) throw new Error("Google no devolvió acceso prolongado. Vuelve a conectar la cuenta.");
  return t.refresh_token;
}

export async function accessTokenFor(refreshToken: string): Promise<string> {
  return (await tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" })).access_token;
}

/** Canales a los que estás suscrito (hasta 500). Usa el feed RSS público de cada canal, que no consume cuota de la API. */
export async function subscribedChannelIds(accessToken: string): Promise<string[]> {
  const ids: string[] = [];
  let page = "";
  do {
    const url = new URL("https://www.googleapis.com/youtube/v3/subscriptions");
    url.search = new URLSearchParams({ part: "snippet", mine: "true", maxResults: "50", ...(page ? { pageToken: page } : {}) }).toString();
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`YouTube respondió ${res.status}.`);
    const json = (await res.json()) as { items?: { snippet?: { resourceId?: { channelId?: string } } }[]; nextPageToken?: string };
    for (const it of json.items ?? []) {
      const id = it.snippet?.resourceId?.channelId;
      if (id) ids.push(id);
    }
    page = json.nextPageToken ?? "";
  } while (page && ids.length < 500);
  return ids;
}
