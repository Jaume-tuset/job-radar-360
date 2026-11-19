import Link from "next/link";
import { markNotificationsRead, setNotificationRead } from "@/app/actions";
import { PushToggle } from "@/components/PushToggle";
import { PageHeader, relDays } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const KINDS: Record<string, { label: string; tone: string; icon: string }> = {
  resumen: { label: "Resumen diario", tone: "text-info border-info/30", icon: "M4 19V5M4 19h16M8 15v-4M12 15V8M16 15v-6" },
  alta_compatibilidad: { label: "Alta compatibilidad", tone: "text-good border-good/30", icon: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z" },
  salario: { label: "Salario", tone: "text-warn border-warn/30", icon: "M12 2v20M17 6.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.8 5 3.5 5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3" },
  cierre: { label: "Cierre", tone: "text-bad border-bad/30", icon: "M6 6l12 12M18 6L6 18" },
  nueva: { label: "Nuevas", tone: "text-accent border-accent/30", icon: "M12 5v14M5 12h14" },
  fallo: { label: "Fallo", tone: "text-bad border-bad/30", icon: "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" },
};

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 ${className ?? ""}`} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export default async function Notifications({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const kind = sp.kind && sp.kind in KINDS ? sp.kind : undefined;
  const onlyUnread = sp.unread === "1";
  const sb = await supabaseServer();

  const { data: all } = await sb.from("notifications").select("id, kind, title, body, offer_id, created_at, read_at, email_sent_at, push_sent_at").order("created_at", { ascending: false }).limit(300);
  const list = (all ?? []).filter((n) => (!kind || n.kind === kind) && (!onlyUnread || !n.read_at));
  const unread = (all ?? []).filter((n) => !n.read_at).length;
  const count = (k: string) => (all ?? []).filter((n) => n.kind === k).length;
  const last24h = (all ?? []).filter((n) => Date.now() - new Date(n.created_at).getTime() < 86400000);
  const { data: lastRun } = await sb.from("runs").select("status, started_at, finished_at, stats").neq("status", "running").order("started_at", { ascending: false }).limit(1).maybeSingle();

  const tabHref = (k?: string, u?: boolean) => `/notificaciones${k || u ? "?" : ""}${k ? `kind=${k}` : ""}${k && u ? "&" : ""}${u ? "unread=1" : ""}`;
  const tab = (active: boolean) => `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${active ? "bg-accent/15 font-medium text-fg" : "text-muted hover:bg-panel-2/60 hover:text-fg"}`;

  return (
    <>
      <PageHeader title="Notificaciones" desc="Avisos de búsquedas, ofertas que encajan, salarios, cierres y fallos. Filtra por tipo y marca lo que ya has visto.">
        <div className="flex flex-wrap gap-2">
          <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
          <form action={markNotificationsRead}>
            <button className="btn">Marcar todo como leído</button>
          </form>
        </div>
      </PageHeader>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <div className="text-xs text-faint">Sin leer</div>
          <div className="kpi-num text-accent">{unread}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-faint">Últimas 24 h</div>
          <div className="kpi-num">{last24h.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-faint">Alta compatibilidad</div>
          <div className="kpi-num text-good">{count("alta_compatibilidad")}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-faint">Última búsqueda</div>
          <div className="mt-1 text-sm">
            {lastRun ? (
              <>
                <span className={lastRun.status === "ok" ? "text-good" : "text-bad"}>{lastRun.status}</span>{" "}
                <span className="text-muted">· {relDays(lastRun.started_at)}</span>
              </>
            ) : (
              <span className="text-muted">Sin búsquedas</span>
            )}
          </div>
        </div>
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto pb-1">
        <Link href={tabHref(undefined, onlyUnread)} className={tab(!kind)}>Todas</Link>
        {Object.entries(KINDS).map(([k, v]) => (
          <Link key={k} href={tabHref(k, onlyUnread)} className={tab(kind === k)}>
            {v.label} <span className="text-faint">{count(k)}</span>
          </Link>
        ))}
        <Link href={tabHref(kind, !onlyUnread)} className={`${tab(onlyUnread)} ml-auto`}>Solo sin leer</Link>
      </div>

      <ul className="space-y-2">
        {list.map((n) => {
          const k = KINDS[n.kind] ?? { label: n.kind, tone: "text-muted border-line", icon: "M12 8v4M12 16h.01" };
          return (
            <li key={n.id} className={`card flex gap-3 p-4 ${n.read_at ? "opacity-70" : "border-accent/40"}`}>
              <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-panel-2/60 ${k.tone}`}>
                <Icon d={k.icon} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
                  <span className={k.tone}>{k.label}</span>
                  <span>· {relDays(n.created_at)}</span>
                  {!n.read_at && <span className="rounded bg-accent/20 px-1.5 text-accent">nueva</span>}
                  {n.email_sent_at && <span>· email enviado</span>}
                  {n.push_sent_at && <span>· push enviado</span>}
                </div>
                <div className="mt-1 text-sm font-medium">{n.title}</div>
                {n.body && <div className="mt-0.5 whitespace-pre-line text-sm text-muted">{n.body}</div>}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                  {n.offer_id && (
                    <Link href={`/ofertas/${n.offer_id}`} className="text-accent underline-offset-2 hover:underline">
                      Ver oferta →
                    </Link>
                  )}
                  <form action={setNotificationRead.bind(null, n.id, !n.read_at)}>
                    <button className="text-muted hover:text-fg">{n.read_at ? "Marcar como no leída" : "Marcar como leída"}</button>
                  </form>
                </div>
              </div>
            </li>
          );
        })}
        {!list.length && <li className="card p-6 text-sm text-muted">{onlyUnread || kind ? "Nada con este filtro." : "Sin notificaciones todavía."}</li>}
      </ul>
    </>
  );
}
