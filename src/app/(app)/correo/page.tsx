import Link from "next/link";
import { MailButtons } from "@/components/MailButtons";
import { PageHeader, relDays } from "@/components/ui";
import { fetchMailbox, unanswered, type MailCat, type MailRow } from "@/lib/gmail";
import { env } from "@/lib/env";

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

function Kpi({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-faint">{label}</div>
      <div className={`kpi-num ${tone ?? ""}`}>{value}</div>
    </div>
  );
}

export default async function Correo() {
  let inbox: MailRow[] = [];
  let sent: MailRow[] = [];
  let error: string | null = null;
  try {
    ({ inbox, sent } = await fetchMailbox(14));
  } catch (e) {
    error = (e as Error).message;
  }
  const waiting = unanswered(inbox, sent, env.ownerEmail());
  const unread = inbox.filter((m) => m.unread).length;

  return (
    <>
      <PageHeader title="Correo" desc="Tu Gmail de los últimos 14 días: qué espera respuesta, qué has enviado y qué llega cada día." />

      {error && <p className="card mb-4 border-bad/40 p-4 text-sm text-bad">No se pudo conectar con Gmail: {error}</p>}

      {!error && (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Sin responder" value={waiting.length} tone={waiting.length ? "text-warn" : ""} />
            <Kpi label="Sin leer" value={unread} tone="text-accent" />
            <Kpi label="Enviados (14 días)" value={sent.length} />
            <Kpi label="Recibidos (14 días)" value={inbox.length} />
          </div>

          <section className="mb-6">
            <h2 className="mb-2 text-base font-semibold">Esperan tu respuesta</h2>
            {!waiting.length ? (
              <p className="card p-5 text-sm text-muted">No tienes correos pendientes de respuesta.</p>
            ) : (
              <ul className="card divide-y divide-line">
                {waiting.slice(0, 30).map((m) => (
                  <li key={m.uid} className="space-y-2 p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <Link href={"/correo/mensaje/INBOX/" + m.uid} className={"min-w-0 truncate text-sm hover:text-accent " + (m.unread ? "font-semibold" : "")}>{m.subject}</Link>
                      <span className="text-xs text-faint">{relDays(m.date)}</span>
                    </div>
                    <div className="truncate text-xs text-muted">{m.from}</div>
                    <MailButtons uid={m.uid} to={m.fromAddress} subject={m.subject} messageId={m.messageId} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mb-6">
            <h2 className="mb-2 text-base font-semibold">Bandeja por tipo</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {ORDER.map((cat) => {
                const list = inbox.filter((r) => r.category === cat);
                if (!list.length) return null;
                const u = list.filter((r) => r.unread).length;
                return (
                  <section key={cat} className="card p-5">
                    <h3 className="mb-2 text-sm font-semibold">
                      {LABEL[cat]} <span className="text-faint">({list.length}{u ? `, ${u} sin leer` : ""})</span>
                    </h3>
                    <ul className="divide-y divide-line text-sm">
                      {list.slice(0, 10).map((r) => (
                        <li key={r.uid} className="flex items-start gap-2 py-2">
                          <div className="min-w-0 flex-1">
                            <Link href={"/correo/mensaje/INBOX/" + r.uid} className={"block truncate hover:text-accent " + (r.unread ? "font-semibold" : "")}>{r.subject}</Link>
                            <div className="truncate text-xs text-muted">{r.from} · {relDays(r.date)}</div>
                          </div>
                          <MailButtons uid={r.uid} to={r.fromAddress} subject={r.subject} messageId={r.messageId} compact />
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">Enviados (14 días)</h2>
            {!sent.length ? (
              <p className="card p-5 text-sm text-muted">No has enviado correos en los últimos 14 días.</p>
            ) : (
              <ul className="card divide-y divide-line text-sm">
                {sent.slice(0, 30).map((m) => (
                  <li key={m.uid} className="flex flex-wrap items-baseline justify-between gap-2 p-3">
                    <Link href={"/correo/mensaje/sent/" + m.uid} className="min-w-0 truncate hover:text-accent">{m.subject}</Link>
                    <span className="truncate text-xs text-muted">a {m.to} · {relDays(m.date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
