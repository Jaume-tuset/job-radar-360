import Link from "next/link";
import { markNotificationsRead } from "@/app/actions";
import { PushToggle } from "@/components/PushToggle";
import { PageHeader, fmtDate } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Notifications() {
  const sb = await supabaseServer();
  const { data } = await sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <PageHeader title="Notificaciones" desc="Resumen diario, ofertas >85%, salarios interesantes, cierres y fallos.">
        <div className="flex gap-2">
          <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
          <form action={markNotificationsRead}>
            <button className="btn">Marcar todo como leído</button>
          </form>
        </div>
      </PageHeader>
      <ul className="space-y-2">
        {(data ?? []).map((n) => (
          <li key={n.id} className={`card p-4 ${n.read_at ? "opacity-70" : "border-accent/40"}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
              <span className="chip">{n.kind}</span>
              {fmtDate(n.created_at, true)}
              {n.email_sent_at && <span>· email enviado</span>}
              {n.push_sent_at && <span>· push enviado</span>}
            </div>
            <div className="mt-1 text-sm font-medium">{n.offer_id ? <Link href={`/ofertas/${n.offer_id}`} className="hover:text-accent">{n.title}</Link> : n.title}</div>
            {n.body && <div className="mt-0.5 whitespace-pre-line text-sm text-muted">{n.body}</div>}
          </li>
        ))}
        {!data?.length && <li className="card p-6 text-sm text-muted">Sin notificaciones.</li>}
      </ul>
    </>
  );
}
