import Link from "next/link";
import { FinanceImport } from "@/components/FinanceImport";
import { PageHeader, fmtEur } from "@/components/ui";
import { analyze, type Tx } from "@/lib/finance";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CAT_LABEL: Record<string, string> = {
  nomina: "Nómina", vivienda: "Vivienda", suministros: "Suministros", supermercado: "Supermercado", restaurantes: "Restaurantes",
  transporte: "Transporte", suscripciones: "Suscripciones", seguros: "Seguros", compras: "Compras", ocio: "Ocio", salud: "Salud",
  comisiones: "Comisiones", transferencias: "Transferencias", ingresos_otros: "Otros ingresos", otros: "Otros",
};

export default async function Finanzas() {
  const sb = await supabaseServer();
  const since = new Date();
  since.setMonth(since.getMonth() - 13);
  const { data } = await sb
    .from("bank_transactions")
    .select("account, occurred_on, description, amount, balance, category")
    .gte("occurred_on", since.toISOString().slice(0, 10))
    .order("occurred_on", { ascending: false })
    .limit(20000);
  const txs: Tx[] = (data ?? []).map((r) => ({
    account: r.account as 1 | 2,
    occurredOn: String(r.occurred_on),
    description: r.description,
    amount: Number(r.amount),
    balance: r.balance == null ? null : Number(r.balance),
    category: r.category,
  }));
  const a = analyze(txs);
  const pct = (n: number | null) => (n == null ? "—" : `${Math.round(n * 100)} %`);

  return (
    <>
      <PageHeader title="Finanzas" desc="Importa tus extractos de las dos cuentas, mira cómo avanzas y recibe recomendaciones generales.">
        <Link href="/finanzas/extractos" className="btn-primary">Dashboard privado (extractos)</Link>
        <Link href="/api/finanzas/export" className="btn">Exportar todo (Excel)</Link>
        <Link href="/api/finanzas/export?format=csv" className="btn">Exportar todo (CSV)</Link>
        <Link href="/api/finanzas/export?account=1" className="btn">Cuenta 1</Link>
        <Link href="/api/finanzas/export?account=2" className="btn">Cuenta 2</Link>
        <Link href="/api/finanzas/export?account=1&format=csv" className="btn">Cuenta 1 (CSV)</Link>
        <Link href="/api/finanzas/export?account=2&format=csv" className="btn">Cuenta 2 (CSV)</Link>
      </PageHeader>

      <div className="mb-4">
        <FinanceImport />
      </div>

      {!txs.length ? (
        <div className="card p-6 text-sm text-muted">Todavía no hay movimientos. Sube el Excel de cada cuenta y aquí aparecerá el análisis.</div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card p-4"><div className="text-xs text-faint">Saldo cuenta 1</div><div className="kpi-num">{fmtEur(a.balances[1]) ?? "—"}</div></div>
            <div className="card p-4"><div className="text-xs text-faint">Saldo cuenta 2</div><div className="kpi-num">{fmtEur(a.balances[2]) ?? "—"}</div></div>
            <div className="card p-4"><div className="text-xs text-faint">Ahorro {a.lastFull?.month ?? "último mes"}</div><div className="kpi-num text-good">{a.lastFull ? fmtEur(a.lastFull.income - a.lastFull.expenses) : "—"}</div></div>
            <div className="card p-4"><div className="text-xs text-faint">Tasa de ahorro</div><div className="kpi-num">{pct(a.lastFull?.rate ?? null)}</div></div>
          </div>

          <div className="mb-4 grid gap-4 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="mb-2 text-sm font-semibold">Recomendaciones</h2>
              <ul className="list-disc space-y-2 pl-5 text-sm text-muted">{a.recos.map((r) => <li key={r}>{r}</li>)}</ul>
              <p className="mt-3 text-xs text-faint">Son criterios generales a partir de tus movimientos. No son asesoramiento de inversión personalizado.</p>
            </section>
            <section className="card p-5">
              <h2 className="mb-2 text-sm font-semibold">Ingresos y gastos por mes</h2>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-faint"><tr><th className="py-1">Mes</th><th className="text-right">Ingresos</th><th className="text-right">Gastos</th><th className="text-right">Ahorro</th></tr></thead>
                <tbody>
                  {a.months.slice(0, 6).map((m) => (
                    <tr key={m.month} className="border-t border-line">
                      <td className="py-1.5">{m.month}</td>
                      <td className="text-right tabular-nums">{fmtEur(m.income)}</td>
                      <td className="text-right tabular-nums">{fmtEur(m.expenses)}</td>
                      <td className={`text-right tabular-nums ${m.saved >= 0 ? "text-good" : "text-bad"}`}>{fmtEur(m.saved)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="mb-2 text-sm font-semibold">Dónde se va el dinero (últimos 3 meses)</h2>
              {a.topCategories.length ? (
                <ul className="space-y-2 text-sm">
                  {a.topCategories.map((c) => (
                    <li key={c.category}>
                      <div className="flex justify-between"><span>{CAT_LABEL[c.category] ?? c.category}</span><span className="tabular-nums text-muted">{fmtEur(c.total)} · {Math.round(c.share * 100)} %</span></div>
                      <div className="mt-1 h-1.5 rounded bg-panel-2"><div className="h-1.5 rounded bg-accent" style={{ width: `${Math.round(c.share * 100)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Sin gastos recientes.</p>}
            </section>
            <section className="card p-5">
              <h2 className="mb-2 text-sm font-semibold">Suscripciones detectadas</h2>
              {a.subscriptions.length ? (
                <ul className="space-y-1 text-sm">
                  {a.subscriptions.map((s) => (
                    <li key={s.name} className="flex justify-between"><span className="truncate text-muted">{s.name}</span><span className="tabular-nums">{fmtEur(s.monthly)}/mes</span></li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">No he detectado suscripciones.</p>}
            </section>
          </div>
        </>
      )}
    </>
  );
}
