import "server-only";
import { ImapFlow } from "imapflow";
import nodemailer from "nodemailer";

export type MailCat = "importante" | "trabajo" | "actualizaciones" | "social" | "ofertas" | "otros";

export interface MailRow {
  uid: number;
  messageId: string;
  from: string;
  fromAddress: string;
  to: string;
  subject: string;
  date: string;
  unread: boolean;
  bulk: boolean;
  category: MailCat;
}

const RULES: [MailCat, RegExp][] = [
  ["importante", /alerta de seguridad|seguridad|verificaci|contrase|security|factura|banco|pago|cita|urgente|hacienda|seguro|respuesta a tu|entrevista/],
  ["trabajo", /candidatura|vacante|empleo|oferta de trabajo|seleccion|selección|recruit|talent|bizneo|factorial|infojobs|indeed|tecnoempleo|himalayas|adzuna|jooble|jungle|hinojosa|application|job|trabajo|desarrollador|programador/],
  ["social", /facebook|instagram|linkedin|tiktok|twitter|x\.com|github|youtube|discord|reddit|pinterest/],
  ["ofertas", /oferta|descuento|rebaja|promo|newsletter|novedad|webinar|curso|%|unsubscribe|marketing|news|welcome|bienvenid/],
  ["actualizaciones", /no-?reply|donotreply|notification|notificaci|aviso|update|actualiz|receipt|recibo|currículum|curriculum/],
];

/** Clasifica por remitente y asunto. Gana la primera regla que encaja, en el orden de la lista. */
export function categorize(from: string, subject: string): MailCat {
  const t = `${from} ${subject}`.toLowerCase();
  for (const [cat, re] of RULES) if (re.test(t)) return cat;
  return "otros";
}

const AUTOMATED = /indeedapply|system@vercel|security|seguridad|no-?reply|donotreply|notification|notificaci|mailer|bounce|newsletter|novedades|boletin|boletín|marketing|news|promo|alertas|alerta|team@|hello@|welcome|info@|support@|clientes@|learning@|ofertas@|log@|noticias|digest|updates?@/i;
/** Correos comerciales o automáticos: no se marcan como "pendientes de respuesta". */
const PROMO_SUBJECT = /black friday|oferta|descuento|rebaja|promo|novedad|newsletter|webinar|curso|%|€|hoy|última oportunidad|te quedan|ya llega|prepárate|disponible|bienvenid|welcome|unsubscribe/i;

function config() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("Falta configurar GMAIL_USER y GMAIL_APP_PASSWORD.");
  return { user, pass };
}

async function connect() {
  const { user, pass } = config();
  const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass }, logger: false });
  try {
    await client.connect();
  } catch (e) {
    const err = e as { responseText?: string; message?: string };
    throw new Error(`IMAP: ${err.responseText ?? err.message ?? "error de conexión"}`);
  }
  return client;
}

type Env = { envelope?: { from?: { name?: string; address?: string }[]; to?: { name?: string; address?: string }[]; subject?: string; messageId?: string }; flags?: Set<string>; internalDate?: Date | string; uid: number; headers?: Buffer | string };

/** Boletines y envíos masivos: traen cabecera List-Unsubscribe o Precedence bulk/list. */
function isBulk(h?: Buffer | string): boolean {
  if (!h) return false;
  const t = String(h);
  return /^list-unsubscribe:/im.test(t) || /^precedence:s*(bulk|list|junk)/im.test(t);
}

function toRow(m: Env): MailRow {
  const from = m.envelope?.from?.[0];
  const to = m.envelope?.to?.[0];
  const fromAddress = (from?.address ?? "").toLowerCase();
  const fromTxt = from ? `${from.name ?? ""} <${from.address ?? ""}>`.trim() : "";
  const subject = m.envelope?.subject ?? "(sin asunto)";
  return {
    uid: m.uid,
    messageId: m.envelope?.messageId ?? "",
    from: fromTxt,
    fromAddress,
    to: to?.address ?? "",
    subject,
    date: new Date(m.internalDate ?? Date.now()).toISOString(),
    unread: !m.flags?.has("\Seen"),
    bulk: isBulk(m.headers),
    category: categorize(fromTxt, subject),
  };
}

/** Lee correos de la bandeja de entrada y de enviados, y de la papelera (solo lectura). */
let cache: { at: number; days: number; data: { inbox: MailRow[]; sent: MailRow[] } } | null = null;
const CACHE_MS = 120_000;

/** Lee correos (bandeja y enviados). Guarda el resultado 2 minutos para que la página cargue rápido; "fresh" fuerza una lectura nueva. */
export async function fetchMailbox(days = 14, fresh = false): Promise<{ inbox: MailRow[]; sent: MailRow[]; at: number }> {
  if (!fresh && cache && cache.days === days && Date.now() - cache.at < CACHE_MS) return { ...cache.data, at: cache.at };
  const data = await fetchMailboxRaw(days);
  cache = { at: Date.now(), days, data };
  return { ...data, at: cache.at };
}

async function fetchMailboxRaw(days: number): Promise<{ inbox: MailRow[]; sent: MailRow[] }> {
  const client = await connect();
  try {
    const boxes = await client.list();
    const sentPath = boxes.find((b) => b.specialUse === "\Sent")?.path ?? "[Gmail]/Enviados";
    const since = new Date(Date.now() - days * 86400000);
    const readBox = async (path: string, limit: number) => {
      const lock = await client.getMailboxLock(path, { readOnly: true });
      try {
        const uids = (await client.search({ since }, { uid: true })) || [];
        const recent = uids.slice(-limit).reverse();
        const out: MailRow[] = [];
        if (recent.length) {
          for await (const msg of client.fetch(recent, { envelope: true, flags: true, internalDate: true, headers: ["list-unsubscribe", "precedence"] }, { uid: true })) out.push(toRow(msg as Env));
        }
        return out;
      } finally {
        lock.release();
      }
    };
    const inbox = await readBox("INBOX", 80);
    const sent = await readBox(sentPath, 60);
    return { inbox, sent };
  } finally {
    await client.logout();
  }
}

/** Correos recibidos de personas (no automáticos) a los que no has escrito después. */
export function unanswered(inbox: MailRow[], sent: MailRow[], self: string): MailRow[] {
  const replied = new Map<string, number>();
  for (const s of sent) {
    if (!s.to) continue;
    const t = new Date(s.date).getTime();
    replied.set(s.to.toLowerCase(), Math.max(replied.get(s.to.toLowerCase()) ?? 0, t));
  }
  return inbox.filter((m) => {
    if (!m.fromAddress || m.fromAddress === self.toLowerCase()) return false;
    if (AUTOMATED.test(m.fromAddress) || AUTOMATED.test(m.from)) return false;
    if (m.bulk) return false;
    if (PROMO_SUBJECT.test(m.subject)) return false;
    if (m.category === "ofertas" || m.category === "actualizaciones" || m.category === "social") return false;
    const last = replied.get(m.fromAddress) ?? 0;
    return new Date(m.date).getTime() > last;
  });
}

/** Envía un correo desde tu cuenta. Solo se llama cuando tú pulsas Enviar. */
export async function sendMail(p: { to: string; subject: string; text: string; inReplyTo?: string }) {
  const { user, pass } = config();
  const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({
    from: user,
    to: p.to,
    subject: p.subject,
    text: p.text,
    ...(p.inReplyTo ? { inReplyTo: p.inReplyTo, references: p.inReplyTo } : {}),
  });
}

/** Mueve un correo a la papelera de Gmail (no lo borra para siempre). */
export async function trashMail(uid: number) {
  const client = await connect();
  try {
    const boxes = await client.list();
    const trash = boxes.find((b) => b.specialUse === "\Trash")?.path ?? "[Gmail]/Papelera";
    const lock = await client.getMailboxLock("INBOX");
    try {
      await client.messageMove(String(uid), trash, { uid: true });
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }
}

/** Abre un correo completo (texto), de la bandeja de entrada o de enviados. Solo lectura. */
export async function readMessage(box: "INBOX" | "sent", uid: number) {
  const { simpleParser } = await import("mailparser");
  const client = await connect();
  try {
    let path = "INBOX";
    if (box === "sent") {
      const boxes = await client.list();
      path = boxes.find((b) => b.specialUse === "\Sent")?.path ?? "[Gmail]/Enviados";
    }
    const lock = await client.getMailboxLock(path, { readOnly: true });
    try {
      const msg = await client.fetchOne(String(uid), { source: true, envelope: true }, { uid: true });
      if (!msg || !msg.source) return null;
      const parsed = await simpleParser(msg.source);
      const text = parsed.text?.trim() || (parsed.html ? String(parsed.html).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\n{3,}/g, "\n\n").trim() : "(Este correo no tiene texto)");
      return {
        subject: parsed.subject ?? "(sin asunto)",
        from: parsed.from?.text ?? "",
        to: parsed.to ? (Array.isArray(parsed.to) ? parsed.to.map((t) => t.text).join(", ") : parsed.to.text) : "",
        date: parsed.date ? parsed.date.toISOString() : new Date().toISOString(),
        messageId: parsed.messageId ?? "",
        fromAddress: (parsed.from?.value?.[0]?.address ?? "").toLowerCase(),
        text,
        attachments: parsed.attachments.map((a) => ({ name: a.filename ?? "archivo", size: a.size })),
      };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }
}
