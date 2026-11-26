import Link from "next/link";
import { RunButton } from "@/components/RunButton";
import { PageHeader, relDays } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { loadCompletedSessions } from "@/lib/gym/load";
import { overview } from "@/lib/gym/stats";
import { loadNews } from "@/lib/news";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Date().toLocaleString("es-ES", { hour: "2-digit", hour12: false, timeZone: "Europe/Madrid" }));
  return h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
}

const eur = (n: number) => `${Math.round(n).toLocaleString("es-ES")} €`;

function Block({ href, title, children }: { href: string; title: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="card block p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-accent/50">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-xs text-accent">Abrir →</span>
      </div>
      <div className="space-y-1.5 text-sm text-muted">{children}</div>
    </Link>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <div className="text-[11px] text-faint">{label}</div>
      <div className={`text-lg font-semibold tabular-nums ${tone ?? ""}`}>{value}</div>
    </div>
  );
}

export default async function Inicio() {
  const { sb, user } = await requireUser();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const active = () => sb.from("offers").select("id", { count: "exact", head: true }).in("status", ["activa", "no_verificada"]);

  const [act, high, applied, unread, lastRunRes, bank, planned, sessions, news] = await Promise.all([
    active(),
    active().gte("score_total", 80),
    sb.from("user_offers").select("offer_id", { count: "exact", head: true }).in("status", ["enviada", "entrevista", "contratado"]),
    sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    sb.from("runs").select("status, started_at").neq("status", "running").order("started_at", { ascending: false }).limit(1).maybeSingle(),
    sb.from("bank_transactions").select("amount, category").gte("occurred_on", monthStart),
    sb.from("planned_sessions").select("label, planned_on").eq("user_id", user.id).eq("status", "pending").is("session_id", null).gte("planned_on", today).order("planned_on").limit(1),
    loadCompletedSessions(sb, user.id, 300),
    loadNews(),
  ]);
  const lastRun = lastRunRes.data;

  const g = overview(sessions, now);
  const txs = bank.data ?? [];
  const income = txs.filter((t) => Number(t.amount) > 0 && t.category !== "transferencias").reduce((s, t) => s + Number(t.amount), 0);
  const expenses = txs.filter((t) => Number(t.amount) < 0 && t.category !== "transferencias").reduce((s, t) => s - Number(t.amount), 0);
  const next = planned.data?.[0];
  const lastWorkout = g.lastSession;

  return (
    <>
      <PageHeader title={`${greeting()}, Jaume`} desc={`Tu situación de hoy · ${now.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" })}`}>
        <RunButton />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Block href="/trabajo" title="Trabajo">
          <div className="grid grid-cols-3 gap-3 pb-2">
            <Stat label="Ofertas activas" value={String(act.count ?? 0)} />
            <Stat label="Compat. ≥ 80 %" value={String(high.count ?? 0)} tone="text-good" />
            <Stat label="Candidaturas" value={String(applied.count ?? 0)} />
          </div>
          <div className="text-faint">Próxima búsqueda: 15:00 (Madrid)</div>
        </Block>

        <Block href="/vida/gym" title="Gimnasio">
          <div className="grid grid-cols-3 gap-3 pb-2">
            <Stat label="Entrenos semana" value={String(g.sessions)} />
            <Stat label="Racha" value={`${g.streakWeeks} sem.`} tone="text-good" />
            <Stat label="Volumen semana" value={`${Math.round(g.volume).toLocaleString("es-ES")} kg`} />
          </div>
          <div>{next ? `Próxima: ${next.label}` : "Nada planificado esta semana"}</div>
          <div className="text-faint">{lastWorkout ? `Último: ${lastWorkout.name} · ${new Date(lastWorkout.startedAt).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}` : "Sin entrenos guardados todavía"}</div>
        </Block>

        <Block href="/finanzas" title="Finanzas del mes">
          <div className="grid grid-cols-3 gap-3 pb-2">
            <Stat label="Ingresos" value={eur(income)} tone="text-good" />
            <Stat label="Gastos" value={eur(expenses)} />
            <Stat label="Ahorro" value={eur(income - expenses)} tone={income - expenses >= 0 ? "text-good" : "text-bad"} />
          </div>
          <div className="text-faint">{txs.length ? "Movimientos importados de este mes" : "Sin movimientos importados este mes"}</div>
        </Block>

        <Block href="/noticias" title="Noticias">
          {news.items.length === 0 ? (
            <div className="text-faint">Sin titulares todavía</div>
          ) : (
            news.items.slice(0, 3).map((n) => (
              <div key={n.link} className="truncate">
                <span className="text-faint">{n.source} · </span>{n.title}
              </div>
            ))
          )}
          {news.failed.length > 0 && <div className="text-xs text-warn">Sin leer: {news.failed.join(", ")}</div>}
        </Block>

        <Block href="/sistema" title="Sistema">
          <div>{unread.count ?? 0} avisos sin leer</div>
          <div>
            Última búsqueda:{" "}
            {lastRun ? (
              <span className={lastRun.status === "ok" ? "text-good" : "text-warn"}>
                {lastRun.status} · {relDays(lastRun.started_at as string) ?? ""}
              </span>
            ) : (
              "todavía no ha corrido"
            )}
          </div>
        </Block>
      </div>
    </>
  );
}
