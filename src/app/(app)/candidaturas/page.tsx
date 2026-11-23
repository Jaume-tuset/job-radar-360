import { RefreshButton } from "@/components/RefreshButton";
import Link from "next/link";
import { FavButton, StatusSelect } from "@/components/OfferActions";
import { Empty, ModalityBadge, PageHeader, Salary, ScoreBadge, fmtDate } from "@/components/ui";
import type { OfferRow } from "@/lib/queries";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const COLUMNS: [string, string][] = [
  ["favorita", "Favoritas"],
  ["pendiente", "Pendientes"],
  ["enviada", "Candidatura enviada"],
  ["entrevista", "Entrevista"],
  ["contratado", "Contratado"],
  ["rechazada", "Rechazada"],
  ["descartada", "Descartada"],
];

type Row = { status: string; favorite: boolean; notes: string | null; applied_at: string | null; next_step: string | null; next_step_at: string | null; updated_at: string; offers: OfferRow };

export default async function Applications({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f } = await searchParams;
  const sb = await supabaseServer();
  let q = sb
    .from("user_offers")
    .select("status, favorite, notes, applied_at, next_step, next_step_at, updated_at, offers!inner(id, title, company_name, modality, track, score_total, score_label, salary_min, salary_max, salary_period, salary_currency, salary_is_estimate, net_monthly_estimate, status, url, city)")
    .order("updated_at", { ascending: false });
  if (f === "favoritas") q = q.eq("favorite", true);
  const { data } = await q;
  const rows = (data ?? []) as unknown as Row[];
  const upcoming = rows.filter((r) => r.next_step_at && new Date(r.next_step_at) > new Date()).sort((a, b) => a.next_step_at!.localeCompare(b.next_step_at!));

  return (
    <>
      <PageHeader title="Candidaturas" desc="Seguimiento de todas tus solicitudes y ofertas guardadas.">
        <RefreshButton />
        <div className="flex gap-2">
          <Link href="/candidaturas" className={`btn ${!f ? "border-accent/60" : ""}`}>Todas</Link>
          <Link href="/candidaturas?f=favoritas" className={`btn ${f === "favoritas" ? "border-accent/60" : ""}`}>Favoritas</Link>
        </div>
      </PageHeader>
      {upcoming.length > 0 && (
        <div className="card mb-4 p-4">
          <h2 className="mb-2 text-sm font-semibold">Próximos pasos</h2>
          <ul className="space-y-1 text-sm">
            {upcoming.map((r) => (
              <li key={r.offers.id}>
                <span className="text-accent">{fmtDate(r.next_step_at, true)}</span> · {r.next_step} —{" "}
                <Link href={`/ofertas/${r.offers.id}`} className="hover:text-accent">{r.offers.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!rows.length ? (
        <Empty title="Sin candidaturas todavía">Marca ofertas como favoritas o cambia su estado desde cualquier panel.</Empty>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {COLUMNS.map(([key, label]) => {
            const items = rows.filter((r) => (key === "favorita" ? r.favorite && ["pendiente", "favorita"].includes(r.status) : r.status === key && !(key === "pendiente" && r.favorite)));
            return (
              <section key={key} className="w-[290px] shrink-0">
                <h3 className="mb-2 flex items-center justify-between px-1 text-xs font-medium text-muted">
                  {label}
                  <span className="text-faint">{items.length}</span>
                </h3>
                <div className="space-y-2">
                  {items.map((r) => (
                    <div key={r.offers.id} className="card p-3">
                      <div className="flex gap-2.5">
                        <ScoreBadge score={r.offers.score_total} size="sm" />
                        <div className="min-w-0">
                          <Link href={`/ofertas/${r.offers.id}`} className="block text-sm font-medium leading-snug hover:text-accent">{r.offers.title}</Link>
                          <div className="text-xs text-muted">{r.offers.company_name ?? "Empresa no publicada"}</div>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                        <ModalityBadge m={r.offers.modality} />
                        {r.offers.track === "complementario" && <span className="chip">Complementario</span>}
                        {r.offers.status !== "activa" && <span className="chip text-bad">Vacante {r.offers.status}</span>}
                      </div>
                      <div className="mt-1.5 text-xs"><Salary o={r.offers} compact /></div>
                      {r.applied_at && <div className="mt-1 text-[11px] text-faint">Enviada {fmtDate(r.applied_at)}</div>}
                      <div className="mt-2 flex items-center gap-1.5">
                        <StatusSelect offerId={r.offers.id} status={r.status} />
                        <FavButton offerId={r.offers.id} favorite={r.favorite} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
