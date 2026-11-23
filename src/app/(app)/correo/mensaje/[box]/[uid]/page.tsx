import Link from "next/link";
import { notFound } from "next/navigation";
import { MailButtons } from "@/components/MailButtons";
import { PageHeader, fmtDate } from "@/components/ui";
import { readMessage } from "@/lib/gmail";

export const dynamic = "force-dynamic";

export default async function Mensaje({ params }: { params: Promise<{ box: string; uid: string }> }) {
  const { box, uid } = await params;
  if ((box !== "INBOX" && box !== "sent") || !/^\d+$/.test(uid)) notFound();
  const m = await readMessage(box as "INBOX" | "sent", Number(uid)).catch(() => null);
  if (!m) notFound();
  return (
    <>
      <PageHeader title={m.subject} desc={`De: ${m.from} · Para: ${m.to} · ${fmtDate(m.date, true)}`}>
        <Link href="/correo" className="btn">← Volver al correo</Link>
      </PageHeader>
      <article className="card p-6">
        <div className="whitespace-pre-line text-sm leading-relaxed text-fg/90">{m.text}</div>
        {!!m.attachments.length && (
          <div className="mt-5 border-t border-line pt-4 text-xs text-muted">
            Adjuntos: {m.attachments.map((a) => `${a.name} (${Math.round((a.size ?? 0) / 1024)} KB)`).join(", ")}. Los adjuntos no se descargan desde aquí.
          </div>
        )}
        {box === "INBOX" && (
          <div className="mt-5 border-t border-line pt-4">
            <MailButtons uid={Number(uid)} to={m.fromAddress} subject={m.subject} messageId={m.messageId} />
          </div>
        )}
      </article>
    </>
  );
}
