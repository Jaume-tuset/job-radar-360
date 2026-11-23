"use client";

import Link from "next/link";
import { ReplyButton, TrashButton } from "@/components/MailActions";

/** Acciones de un correo recibido: responder y borrar (a la papelera). */
export function MailButtons({ uid, to, subject, messageId, compact }: { uid: number; to: string; subject: string; messageId: string; compact?: boolean }) {
  return (
    <div className={compact ? "flex shrink-0 flex-col items-end gap-1" : "flex flex-wrap items-start gap-3"}>
      <ReplyButton to={to} subject={subject} messageId={messageId} />
      <TrashButton uid={uid} subject={subject} />
    </div>
  );
}
