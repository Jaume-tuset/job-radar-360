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

function Kpi({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel/60 px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-faint">{label}</div>
      <div className={`mt-0.5 text-2xl font-semibold tabular-nums ${tone ?? ""}`}>{value}</div>
    </div>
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
  const unread = inbox.filter((m) => m.unread).length;

  return (
    <>
      <PageHeader title="Correo" desc="Lo que espera tu respuesta, lo que llega y lo que has enviado en los últimos 14 días.">
        {!error && <span className="text-xs text-faint">Actualizado {relDays(new Date(at).toISOString())}</span>}
        <Link href="/correo?fresh=1" className="btn">↻ Actualizar</Link>
      </PageHeader>

      {error && <p className="mb-4 rounded-xl border border-bad/40 p-4 text-sm text-bad">No se pudo conectar con Gmail: {error}</p>}

      {!error && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Sin responder" value={waiting.length} tone={waiting.length ? "text-warn" : ""} />
            <Kpi label="Sin leer" value={unread} tone="text-accent" />
            <Kpi label="Recibidos" value={inbox.length} />
            <Kpi label="Enviados" value={sent.length} />
          </div>

          <div className="grid gap-5 xl:grid-cols-5">
            <section className="xl:col-span-2">
              <h2 className="mb-2 text-sm font-semibold">Esperan tu respuesta <span className="text-faint">({waiting.length})</span></h2>
              {!waiting.length ? (
                <p className="rounded-xl border border-line p-5 text-sm text-muted">Nada pendiente. Todo contestado.</p>
              ) : (
                <ul className="space-y-3">
                  {waiting.slice(0, 25).map((m) => (
                    <li key={m.uid} className="rounded-xl border border-line bg-panel/60 p-4">
                      <Link href={`/correo/mensaje/INBOX/${m.uid}`} className={`block truncate text-sm hover:text-accent ${m.unread ? "font-semibold" : ""}`}>{m.subject}</Link>
                      <div className="mt-0.5 truncate text-xs text-muted">{m.from} · {relDays(m.date)}</div>
                      <div className="mt-3">
                        <MailButtons uid={m.uid} to={m.fromAddress} subject={m.subject} messageId={m.messageId} />
                      </div>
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

          <details className="group mt-6 rounded-xl border border-line bg-panel/60 px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              <span>Enviados</span>
              <span className="text-xs text-faint">{sent.length}</span>
            </summary>
            <ul className="mt-2 divide-y divide-line">
              {sent.slice(0, 25).map((m) => (
                <Row key={m.uid} href={`/correo/mensaje/sent/${m.uid}`} subject={m.subject} meta={`para ${m.to} · ${relDays(m.date)}`} unread={false} />
              ))}
            </ul>
          </details>
        </>
      )}
    </>
  );
}
