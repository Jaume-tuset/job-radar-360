import "server-only";
import { ImapFlow } from "imapflow";

export type MailCat = "importante" | "trabajo" | "actualizaciones" | "social" | "ofertas" | "otros";

export interface MailRow {
  uid: number;
  from: string;
  subject: string;
  date: string;
  unread: boolean;
  category: MailCat;
}

const RULES: [MailCat, RegExp][] = [
  ["social", /facebook|instagram|linkedin|tiktok|twitter|x\.com|github|youtube|discord|reddit|pinterest/],
  ["trabajo", /candidatura|entrevista|empleo|vacante|oferta de trabajo|seleccion|selección|recruit|talent|bizneo|factorial|infojobs|indeed|tecnoempleo|himalayas|adzuna|jooble|jungle|hinojosa|application|job/],
  ["importante", /factura|banco|pago|cita|urgente|seguridad|verificaci|contrase|security|alerta|hacienda|seguro/],
  ["ofertas", /oferta|descuento|rebaja|promo|newsletter|novedad|webinar|curso|%|unsubscribe|marketing|news/],
  ["actualizaciones", /no-?reply|notification|notificaci|aviso|update|actualiz|receipt|recibo/],
];

/** Clasifica un correo por remitente y asunto. Reglas simples: primero gana la que encaja antes. */
export function categorize(from: string, subject: string): MailCat {
  const t = `${from} ${subject}`.toLowerCase();
  for (const [cat, re] of RULES) if (re.test(t)) return cat;
  return "otros";
}

/** Lee los correos recientes de la bandeja de entrada (solo lectura). Usa la contraseña de aplicación guardada en Vercel. */
export async function fetchRecentMail(days = 14, limit = 150): Promise<MailRow[]> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("Falta configurar GMAIL_USER y GMAIL_APP_PASSWORD.");
  const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass }, logger: false });
  try {
    await client.connect();
  } catch (e) {
    const err = e as { responseText?: string; message?: string; code?: string };
    throw new Error(`IMAP: ${err.responseText ?? err.message ?? err.code ?? "error desconocido"}`);
  }
  const out: MailRow[] = [];
  try {
    const lock = await client.getMailboxLock("INBOX", { readOnly: true });
    try {
      const since = new Date(Date.now() - days * 86400000);
      const uids = (await client.search({ since }, { uid: true })) || [];
      const recent = uids.slice(-limit).reverse();
      if (recent.length) {
        for await (const msg of client.fetch(recent, { envelope: true, flags: true, internalDate: true }, { uid: true })) {
          const from = msg.envelope?.from?.[0];
          const fromTxt = from ? `${from.name ?? ""} <${from.address ?? ""}>`.trim() : "";
          const subject = msg.envelope?.subject ?? "(sin asunto)";
          out.push({
            uid: msg.uid,
            from: fromTxt,
            subject,
            date: new Date(msg.internalDate ?? Date.now()).toISOString(),
            unread: !msg.flags?.has("\Seen"),
            category: categorize(fromTxt, subject),
          });
        }
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}
