import Link from "next/link";
import { MailButtons } from "@/components/MailButtons";
import { PageHeader, relDays } from "@/components/ui";
import { env } from "@/lib/env";
import { fetchMailbox, unanswered, type MailCat, type MailRow } from "@/lib/gmail";

export const dynamic = "force-dynamic";

const LABEL: Record<MailCat, string> = {
  importante: "Importantes",
  trabajo: "Trabajo",
  actualizaciones: "Actualizaciones",
  social: "Social",
  ofertas: "Ofertas y novedades",
  otros: "Otros",
};
const ORDER: MailCat[] = ["importante", "trabajo", "actualizaciones", "social", "ofertas", "otros"];
const VIEWS: Record<string, string> = {
  "sin-responder": "Sin responder",
  "sin-leer": "Sin leer",
  recibidos: "Recibidos",
  enviados: "Enviados",
};

function Kpi({ href, label, value, tone, active }: { href: string; label: string; value: number; tone?: string; active?: boolean }) {
  return (
    <Link href={href} className={`rounded-xl border px-4 py-3 transition hover:border-accent/60 ${active ? "border-accent/60 bg-accent/10" : "border-line bg-panel/60"}`}>
      <div className="text-[11px] uppercase tracking-wide text-faint">{label}</div>
      <div className={`mt-0.5 text-2xl font-semibold tabular-nums ${tone ?? ""}`}>{value}</div>
    </Link>
  );
}

function Row({ href, subject, meta, unread }: { href: string; subject: string; meta: string; unread: boolean }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${unread ? "bg-accent" : "bg-transparent"}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <Link href={href} className={`block truncate text-sm hover:text-accent ${unread ? "font-semibold" : ""}`}>{subject}</Link>
        <div className="truncate text-xs text-faint">{meta}</div>
      </div>
    </li>
  );
}

export default async function Correo({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const view = sp.vista && sp.vista in VIEWS ? sp.vista : "resumen";
  let inbox: MailRow[] = [];
  let sent: MailRow[] = [];
  let at = Date.now();
  let error: string | null = null;
  try {
    ({ inbox, sent, at } = await fetchMailbox(14, sp.fresh === "1"));
  } catch (e) {
    error = (e as Error).message;
  }
  const waiting = unanswered(inbox, sent, env.ownerEmail());
  const unread = inbox.filter((m) => m.unread);

  return (
    <>
      <PageHeader title="Correo" desc="Lo que espera tu respuesta, lo que llega y lo que has enviado en los últimos 14 días.">
        {!error && <span className="text-xs text-faint">Actualizado {relDays(new Date(at).toISOString())}</span>}
        <Link href={view === "resumen" ? "/correo?fresh=1" : `/correo?vista=${view}&fresh=1`} className="btn">↻ Actualizar</Link>
      </PageHeader>

      {error && <p className="mb-4 rounded-xl border border-bad/40 p-4 text-sm text-bad">No se pudo conectar con Gmail: {error}</p>}

      {!error && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi href="/correo?vista=sin-responder" label="Sin responder" value={waiting.length} tone={waiting.length ? "text-warn" : ""} active={view === "sin-responder"} />
            <Kpi href="/correo?vista=sin-leer" label="Sin leer" value={unread.length} tone="text-accent" active={view === "sin-leer"} />
            <Kpi href="/correo?vista=recibidos" label="Recibidos" value={inbox.length} active={view === "recibidos"} />
            <Kpi href="/correo?vista=enviados" label="Enviados" value={sent.length} active={view === "enviados"} />
          </div>

          {view !== "resumen" && (
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">{VIEWS[view]} <span className="text-faint">({view === "sin-responder" ? waiting.length : view === "sin-leer" ? unread.length : view === "recibidos" ? inbox.length : sent.length})</span></h2>
              <Link href="/correo" className="text-sm text-accent hover:underline">← Volver al resumen</Link>
            </div>
          )}

          {view === "sin-responder" && (
            <ul className="space-y-3">
              {!waiting.length && <li className="rounded-xl border border-line p-5 text-sm text-muted">Nada pendiente.</li>}
              {waiting.map((m) => (
                <li key={m.uid} className="rounded-xl border border-line bg-panel/60 p-4">
                  <Link href={`/correo/mensaje/INBOX/${m.uid}`} className={`block truncate text-sm hover:text-accent ${m.unread ? "font-semibold" : ""}`}>{m.subject}</Link>
                  <div className="mt-0.5 truncate text-xs text-muted">{m.from} · {relDays(m.date)}</div>
                  <div className="mt-3"><MailButtons uid={m.uid} to={m.fromAddress} subject={m.subject} messageId={m.messageId} /></div>
                </li>
              ))}
            </ul>
          )}

          {(view === "sin-leer" || view === "recibidos") && (
            <ul className="space-y-3">
              {!(view === "sin-leer" ? unread : inbox).length && <li className="rounded-xl border border-line p-5 text-sm text-muted">Nada por aquí.</li>}
              {(view === "sin-leer" ? unread : inbox).map((m) => (
                <li key={m.uid} className="rounded-xl border border-line bg-panel/60 p-4">
                  <Link href={`/correo/mensaje/INBOX/${m.uid}`} className={`block truncate text-sm hover:text-accent ${m.unread ? "font-semibold" : ""}`}>{m.subject}</Link>
                  <div className="mt-0.5 truncate text-xs text-muted">{m.from} · {relDays(m.date)}</div>
                  <div className="mt-3"><MailButtons uid={m.uid} to={m.fromAddress} subject={m.subject} messageId={m.messageId} /></div>
                </li>
              ))}
            </ul>
          )}

          {view === "enviados" && (
            <ul className="divide-y divide-line rounded-xl border border-line bg-panel/60 px-4">
              {!sent.length && <li className="py-5 text-sm text-muted">No has enviado correos en los últimos 14 días.</li>}
              {sent.map((m) => (
                <Row key={m.uid} href={`/correo/mensaje/sent/${m.uid}`} subject={m.subject} meta={`para ${m.to} · ${relDays(m.date)}`} unread={false} />
              ))}
            </ul>
          )}

          {view === "resumen" && (
            <div className="grid gap-5 xl:grid-cols-5">
              <section className="xl:col-span-2">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Esperan tu respuesta</h2>
                  <Link href="/correo?vista=sin-responder" className="text-xs text-accent hover:underline">Ver todos ({waiting.length})</Link>
                </div>
                {!waiting.length ? (
                  <p className="rounded-xl border border-line p-5 text-sm text-muted">Nada pendiente. Todo contestado.</p>
                ) : (
                  <ul className="space-y-3">
                    {waiting.slice(0, 8).map((m) => (
                      <li key={m.uid} className="rounded-xl border border-line bg-panel/60 p-4">
                        <Link href={`/correo/mensaje/INBOX/${m.uid}`} className={`block truncate text-sm hover:text-accent ${m.unread ? "font-semibold" : ""}`}>{m.subject}</Link>
                        <div className="mt-0.5 truncate text-xs text-muted">{m.from} · {relDays(m.date)}</div>
                        <div className="mt-3"><MailButtons uid={m.uid} to={m.fromAddress} subject={m.subject} messageId={m.messageId} /></div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-3 xl:col-span-3">
                <h2 className="mb-1 text-sm font-semibold">Bandeja por tipo</h2>
                {ORDER.map((cat) => {
                  const list = inbox.filter((r) => r.category === cat);
                  if (!list.length) return null;
                  const u = list.filter((r) => r.unread).length;
                  return (
                    <details key={cat} open={cat === "importante" || cat === "trabajo"} className="group rounded-xl border border-line bg-panel/60 px-4 py-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
                        <span>{LABEL[cat]}</span>
                        <span className="text-xs text-faint">{list.length}{u ? ` · ${u} sin leer` : ""}</span>
                      </summary>
                      <ul className="mt-2 divide-y divide-line">
                        {list.slice(0, 15).map((r) => (
                          <Row key={r.uid} href={`/correo/mensaje/INBOX/${r.uid}`} subject={r.subject} meta={`${r.from} · ${relDays(r.date)}`} unread={r.unread} />
                        ))}
                      </ul>
                    </details>
                  );
                })}
              </section>
            </div>
          )}
        </>
      )}
    </>
  );
}
