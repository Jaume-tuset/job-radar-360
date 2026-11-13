import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { env } from "./env";
import type { NormalizedOffer, Preferences } from "./types";

interface RunInfo {
  userId: string;
  email: string;
  prefs: Preferences;
  runId: string;
  status: string;
  stats: Record<string, number>;
  errors: { stage: string; message: string }[];
  newOfferIds: { id: string; score_total: number; fingerprint: string }[];
  newOffers: NormalizedOffer[];
}

interface Note {
  kind: string;
  title: string;
  body: string;
  offer_id?: string | null;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Crea notificaciones en BD y las envía por email (Resend) y push (Web Push) según preferencias. */
export async function notifyRun(sb: SupabaseClient, r: RunInfo) {
  const n = r.prefs.notify;
  const notes: Note[] = [];
  const idByFp = new Map(r.newOfferIds.map((x) => [x.fingerprint, x.id]));
  const newOnes = r.newOffers.filter((o) => idByFp.has(o.fingerprint));

  if (r.status === "error" || r.errors.length) {
    if (n.failures)
      notes.push({
        kind: "fallo",
        title: r.status === "error" ? "La actualización diaria ha fallado" : "Actualización con incidencias",
        body: r.errors.map((e) => `${e.stage}: ${e.message}`).join("\n").slice(0, 1500),
      });
  }
  if (n.highMatch)
    for (const o of newOnes.filter((x) => x.score.total > 85))
      notes.push({ kind: "alta_compatibilidad", title: `${o.score.total}% · ${o.title}`, body: `${o.company ?? "Empresa no publicada"} · ${o.modality} · ${o.track}`, offer_id: idByFp.get(o.fingerprint) });
  if (n.salary)
    for (const o of newOnes.filter((x) => x.track === "principal" && !x.salaryIsEstimate && (x.salaryAnnualMax ?? 0) >= r.prefs.salaryAlertAnnual))
      notes.push({ kind: "salario", title: `Salario interesante: ${o.salaryAnnualMin?.toLocaleString("es-ES")}–${o.salaryAnnualMax?.toLocaleString("es-ES")} €/año`, body: `${o.title} · ${o.company ?? ""}`, offer_id: idByFp.get(o.fingerprint) });

  // Ofertas que sigo (favoritas/enviadas/entrevista) que han dejado de verse → "próximas a cerrar / cerradas".
  if (n.closing) {
    const { data } = await sb
      .from("user_offers")
      .select("offer_id, status, offers!inner(title, status, company_name)")
      .eq("user_id", r.userId)
      .in("status", ["favorita", "enviada", "entrevista", "pendiente"])
      .in("offers.status", ["no_verificada", "cerrada"]);
    for (const row of (data ?? []) as unknown as { offer_id: string; offers: { title: string; status: string; company_name: string | null } }[]) {
      notes.push({
        kind: "cierre",
        title: row.offers.status === "cerrada" ? `Cerrada: ${row.offers.title}` : `Puede estar cerrándose: ${row.offers.title}`,
        body: `${row.offers.company_name ?? ""} — ya no aparece en la fuente.`,
        offer_id: row.offer_id,
      });
    }
  }
  if (n.dailySummary && r.status !== "error") {
    const s = r.stats;
    notes.unshift({
      kind: "resumen",
      title: `Radar diario: ${s.inserted ?? 0} nuevas · ${newOnes.filter((o) => o.score.total >= 80).length} ≥80%`,
      body: `Revisadas ${s.fetched ?? 0} · guardadas ${s.kept ?? 0} · actualizadas ${s.updated ?? 0} · cerradas ${s.closed ?? 0} · fuentes OK ${s.sources_ok ?? 0}`,
    });
  } else if (n.newOffers && newOnes.length) {
    notes.push({ kind: "nueva", title: `${newOnes.length} ofertas nuevas`, body: newOnes.slice(0, 5).map((o) => o.title).join(" · ") });
  }
  if (!notes.length) return;

  const { data: inserted } = await sb
    .from("notifications")
    .insert(notes.map((x) => ({ ...x, user_id: r.userId, run_id: r.runId })))
    .select("id");

  const now = new Date().toISOString();
  const ids = (inserted ?? []).map((x) => x.id as string);

  // Email: un único correo por ejecución.
  if (n.email && env.resendKey()) {
    const top = newOnes.filter((o) => o.score.total >= 70).slice(0, 10);
    const html = `
      <div style="font-family:system-ui,sans-serif;max-width:640px">
        <h2 style="margin:0 0 8px">JOB RADAR 360</h2>
        ${notes.map((x) => `<p style="margin:6px 0"><b>${esc(x.title)}</b><br><span style="color:#555;white-space:pre-line">${esc(x.body)}</span></p>`).join("")}
        ${top.length ? `<h3>Mejores nuevas</h3><ul>${top.map((o) => `<li><a href="${esc(o.url)}">${esc(o.title)}</a> — ${esc(o.company ?? "")} · ${o.score.total}% ${esc(o.score.label)} · ${o.modality}</li>`).join("")}</ul>` : ""}
        <p><a href="${env.appUrl()}">Abrir el dashboard</a></p>
      </div>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendKey()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.mailFrom(), to: [r.email], subject: notes[0].title, html }),
    });
    if (res.ok && ids.length) await sb.from("notifications").update({ email_sent_at: now }).in("id", ids);
  }

  // Push
  if (n.push && env.vapidPublic() && env.vapidPrivate()) {
    webpush.setVapidDetails(`mailto:${r.email}`, env.vapidPublic()!, env.vapidPrivate()!);
    const { data: subs } = await sb.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", r.userId);
    const payload = JSON.stringify({ title: notes[0].title, body: notes.slice(0, 3).map((x) => x.title).join("\n"), url: "/" });
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("id", s.id);
      }
    }
    if (ids.length) await sb.from("notifications").update({ push_sent_at: now }).in("id", ids);
  }
}
