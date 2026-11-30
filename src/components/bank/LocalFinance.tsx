"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ImportPanel } from "./ImportPanel";
import { ACCOUNTS, formatEur, type AccountId } from "@/lib/bank/model";
import { bankDb, CATEGORY_LABEL, ensureSeeds, type BudgetRow, type ImportRow, type SavingsGoalRow, type TransactionRow } from "@/lib/bank/db";
import { buildDashboard, detectInternalTransfers, isOwnTransfer, type Row } from "@/lib/bank/analytics";
import { EMPTY_FILTER, eurosToCents, filterHistory, sortHistory, totalsOf, type HistoryFilter, type SortKey } from "@/lib/bank/history";
import { attachImportFile, downloadImportFile, loadImportFileIds, loadImports, loadRows } from "@/lib/bank/store";
import { deleteAllLocal, deleteBudget, deleteGoal, downloadBackup, loadBudgets, loadGoals, loadTransactions, saveBudget, saveGoal, setOwnTransfer } from "@/lib/bank/manage";

const PAGE = 50;
const THEME_KEY = "finanzas-tema";

const eur = (n: number | null | undefined) => (n == null ? "—" : formatEur(Math.round(n * 100)));
const monthName = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
};

export function LocalFinance() {
  const [ready, setReady] = useState(false);
  const [light, setLight] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [history, setHistory] = useState<TransactionRow[]>([]);
  const [imports, setImports] = useState<ImportRow[]>([]);
  const [importFileIds, setImportFileIds] = useState<string[]>([]);
  const [budgets, setBudgets] = useState<BudgetRow[]>([]);
  const [goals, setGoals] = useState<SavingsGoalRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      await ensureSeeds(bankDb());
      const [r, h, i, b, g, f] = await Promise.all([loadRows(), loadTransactions(), loadImports(), loadBudgets(), loadGoals(), loadImportFileIds()]);
      setRows(r);
      setHistory(h);
      setImports(i);
      setImportFileIds(f);
      setBudgets(b);
      setGoals(g);
      setError(null);
    } catch {
      setError("No se pudo abrir la base de datos local de este navegador. Revisa que no esté bloqueado el almacenamiento.");
    }
  }, []);

  useEffect(() => {
    try {
      setLight(localStorage.getItem(THEME_KEY) === "light");
    } catch {
      /* sin localStorage: se queda en oscuro */
    }
    refresh().finally(() => setReady(true));
  }, [refresh]);

  const downloadOriginal = async (importId: string) => {
    try {
      if (!(await downloadImportFile(importId))) setNotice("Ese archivo no se guardó (importación anterior a esta función).");
    } catch {
      setError("No se pudo leer el archivo guardado de este navegador.");
    }
  };

  const attachOriginal = async (importId: string, file: File) => {
    try {
      await attachImportFile(importId, file);
      setNotice(`Archivo guardado: ${file.name}`);
      await refresh();
    } catch (e) {
      setError(`No se pudo adjuntar el archivo: ${(e as Error).message}`);
    }
  };

  const toggleTheme = () => {
    setLight((v) => {
      const next = !v;
      try {
        localStorage.setItem(THEME_KEY, next ? "light" : "dark");
      } catch {
        /* ignorar */
      }
      return next;
    });
  };

  const dash = useMemo(() => buildDashboard(rows), [rows]);

  return (
    <div className={`fin-root space-y-8 rounded-3xl p-1 transition-colors duration-300 ${light ? "fin-light" : ""}`}>
      <style>{`
        .fin-light {
          --color-bg: #f5f6fa; --color-panel: #ffffff; --color-panel-2: #f0f2f7; --color-line: #e3e6ee; --color-line-2: #d3d8e3;
          --color-fg: #151826; --color-muted: #5b6275; --color-faint: #8b93a7; --color-accent: #3d63dd; --color-accent-2: #2f52c4;
          --color-good: #13875a; --color-warn: #b7791f; --color-bad: #c53a46;
        }
        @media (prefers-reduced-motion: no-preference) { .fin-root .card { transition: transform .2s ease, border-color .2s ease; } .fin-root .card:hover { border-color: var(--color-line-2); } }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-faint">Datos guardados solo en este navegador (IndexedDB). No se envían a ningún servicio.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn text-xs" onClick={toggleTheme} aria-pressed={light}>
            {light ? "Modo oscuro" : "Modo claro"}
          </button>
          <button type="button" className="btn text-xs" onClick={() => downloadBackup().catch(() => setError("No se pudo generar la copia."))} disabled={!ready}>
            Exportar copia de seguridad
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad">{error}</p>}
      {notice && <p className="rounded-xl border border-good/40 bg-good/10 p-3 text-sm text-good">{notice}</p>}

      <ImportPanel onImported={refresh} />

      {!ready ? (
        <div className="grid gap-3 md:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="card h-24 animate-pulse p-4" />)}
        </div>
      ) : rows.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">
          Todavía no hay movimientos. Importa un extracto de imagin o N26 y aquí aparecerá tu dashboard.
        </div>
      ) : (
        <>
          <Kpis dash={dash} />
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2">
              <h2 className="text-sm font-semibold">Ingresos y gastos (12 meses)</h2>
              <BarChart months={dash.months} />
            </section>
            <section className="card p-5">
              <h2 className="text-sm font-semibold">Gastos del mes por categoría</h2>
              <Categories dash={dash} budgets={budgets} />
            </section>
          </div>
          <Budgets budgets={budgets} spent={dash.categoriesThisMonth} onChange={refresh} setError={setError} setNotice={setNotice} />
          <Goals goals={goals} onChange={refresh} setError={setError} />
          <History history={history} onChange={refresh} setError={setError} />
        </>
      )}

      <Imports imports={imports} fileIds={importFileIds} onDownload={downloadOriginal} onAttach={attachOriginal} />
      <DangerZone onDone={refresh} setNotice={setNotice} setError={setError} />
    </div>
  );
}

function Kpis({ dash }: { dash: ReturnType<typeof buildDashboard> }) {
  const cur = dash.currentMonth;
  const cards: { label: string; value: string; tone?: string; hint?: string }[] = [
    { label: "Patrimonio total", value: eur(dash.totalBalance), hint: dash.totalBalance == null ? "Sin saldos en el extracto" : "Suma de los últimos saldos" },
    ...ACCOUNTS.map((a) => ({
      label: `Saldo ${a.label}`,
      value: eur(dash.balances[a.id as AccountId] ? dash.balances[a.id as AccountId]!.cents / 100 : null),
      hint: dash.balances[a.id as AccountId] ? `A ${dash.balances[a.id as AccountId]!.asOf}` : "Sin saldo importado",
    })),
    { label: "Ingresos del mes", value: eur(cur.income), tone: "text-good" },
    { label: "Gastos del mes", value: eur(cur.expenses), tone: "text-bad" },
    { label: "Ahorro del mes", value: eur(cur.saved), tone: cur.saved >= 0 ? "text-good" : "text-bad" },
    { label: "Tasa media de ahorro", value: dash.averageSavingsRate == null ? "—" : `${Math.round(dash.averageSavingsRate * 100)} %`, hint: "Meses completos" },
    { label: "Transferencias propias", value: String(dash.transfersExcluded), hint: "Excluidas de ingresos y gastos" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="card p-4 transition-transform duration-200 hover:-translate-y-0.5">
          <div className="text-xs text-faint">{c.label}</div>
          <div className={`mt-1 text-xl font-semibold tabular-nums ${c.tone ?? ""}`}>{c.value}</div>
          {c.hint && <div className="mt-1 text-[11px] text-faint">{c.hint}</div>}
        </div>
      ))}
    </div>
  );
}

function BarChart({ months }: { months: ReturnType<typeof buildDashboard>["months"] }) {
  if (!months.length) return <p className="mt-4 text-sm text-muted">Sin datos suficientes.</p>;
  const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.expenses)));
  const W = 640;
  const H = 200;
  const slot = W / months.length;
  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${W} ${H + 24}`} className="h-56 w-full" role="img" aria-label="Ingresos y gastos por mes">
        {months.map((m, i) => {
          const x = i * slot + slot * 0.15;
          const bw = slot * 0.3;
          const hi = (m.income / max) * H;
          const he = (m.expenses / max) * H;
          return (
            <g key={m.month}>
              <rect x={x} y={H - hi} width={bw} height={hi} rx={4} fill="var(--color-good)" opacity={0.85}>
                <title>{`${m.month} · ingresos ${eur(m.income)}`}</title>
              </rect>
              <rect x={x + bw + 3} y={H - he} width={bw} height={he} rx={4} fill="var(--color-bad)" opacity={0.85}>
                <title>{`${m.month} · gastos ${eur(m.expenses)}`}</title>
              </rect>
              <text x={x + bw} y={H + 16} textAnchor="middle" fontSize="11" fill="var(--color-muted)">{monthName(m.month)}</text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex gap-4 text-xs text-muted">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-good" />Ingresos</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-bad" />Gastos</span>
      </div>
    </div>
  );
}

function Categories({ dash, budgets }: { dash: ReturnType<typeof buildDashboard>; budgets: BudgetRow[] }) {
  const months = Object.keys(dash.categoriesByMonth).sort().reverse();
  const [month, setMonth] = useState(months[0] ?? dash.currentMonth.month);
  const list = dash.categoriesByMonth[month] ?? [];
  const total = list.reduce((s, c) => s + c.spent, 0);
  return (
    <>
      <select className="input mt-3 w-auto text-xs" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mes">
        {months.map((m) => <option key={m} value={m}>{monthName(m)} {m.slice(0, 4)}</option>)}
      </select>
      {!list.length && <p className="mt-4 text-sm text-muted">Sin gastos en este mes.</p>}
      <ul className="mt-4 space-y-3 text-sm">
      {list.map((c) => {
        const b = month === dash.currentMonth.month ? budgets.find((x) => x.category === c.category) : undefined;
        const pct = b ? Math.min(100, (c.spent / (b.monthlyLimitCents / 100)) * 100) : (c.spent / total) * 100;
        const over = b ? c.spent > b.monthlyLimitCents / 100 : false;
        return (
          <li key={c.category}>
            <div className="flex justify-between gap-2">
              <span>{CATEGORY_LABEL[c.category] ?? c.category}</span>
              <span className={`tabular-nums ${over ? "text-bad" : "text-muted"}`}>
                {eur(c.spent)}{b ? ` / ${eur(b.monthlyLimitCents / 100)}` : ""}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded bg-panel-2">
              <div className={`h-1.5 rounded transition-all duration-500 ${over ? "bg-bad" : "bg-accent"}`} style={{ width: `${pct.toFixed(1)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
    </>
  );
}

function Budgets({ budgets, spent, onChange, setError, setNotice }: { budgets: BudgetRow[]; spent: { category: string; spent: number }[]; onChange: () => void; setError: (s: string | null) => void; setNotice: (s: string | null) => void }) {
  const [category, setCategory] = useState("supermercado");
  const [limit, setLimit] = useState("");
  return (
    <section className="card p-5">
      <h2 className="text-sm font-semibold">Presupuestos mensuales</h2>
      <p className="mb-3 text-xs text-muted">El progreso se calcula con los gastos reales de este mes.</p>
      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await saveBudget(category, Number(limit.replace(",", ".")));
            setLimit("");
            setNotice("Presupuesto guardado.");
            onChange();
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categoría">
          {Object.entries(CATEGORY_LABEL).filter(([k]) => k !== "transferencias" && k !== "ingresos_otros").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input className="input w-36" inputMode="decimal" placeholder="Límite €" value={limit} onChange={(e) => setLimit(e.target.value)} aria-label="Límite mensual en euros" />
        <button className="btn-primary" disabled={!limit}>Guardar</button>
      </form>
      {budgets.length === 0 ? <p className="text-sm text-muted">No tienes presupuestos todavía.</p> : (
        <ul className="divide-y divide-line">
          {budgets.map((b) => {
            const s = spent.find((x) => x.category === b.category)?.spent ?? 0;
            return (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>{CATEGORY_LABEL[b.category] ?? b.category}</span>
                <span className={`tabular-nums ${s > b.monthlyLimitCents / 100 ? "text-bad" : "text-muted"}`}>{eur(s)} / {eur(b.monthlyLimitCents / 100)}</span>
                <button type="button" className="text-xs text-faint underline" onClick={async () => { await deleteBudget(b.id); onChange(); }}>Quitar</button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Goals({ goals, onChange, setError }: { goals: SavingsGoalRow[]; onChange: () => void; setError: (s: string | null) => void }) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("0");
  return (
    <section className="card p-5">
      <h2 className="text-sm font-semibold">Objetivos de ahorro</h2>
      <form
        className="my-3 grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await saveGoal({ name, targetEuros: Number(target.replace(",", ".")), savedEuros: Number(saved.replace(",", ".")) });
            setName("");
            setTarget("");
            setSaved("0");
            onChange();
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <input className="input" placeholder="Nombre (p. ej., Fondo de emergencia)" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" inputMode="decimal" placeholder="Objetivo €" value={target} onChange={(e) => setTarget(e.target.value)} />
        <input className="input" inputMode="decimal" placeholder="Ahorrado €" value={saved} onChange={(e) => setSaved(e.target.value)} />
        <button className="btn-primary" disabled={!name || !target}>Añadir</button>
      </form>
      {goals.length === 0 ? <p className="text-sm text-muted">Sin objetivos.</p> : (
        <ul className="space-y-3">
          {goals.map((g) => {
            const pct = Math.min(100, (g.savedCents / g.targetCents) * 100);
            return (
              <li key={g.id} className="text-sm">
                <div className="flex justify-between gap-2">
                  <span>{g.name}</span>
                  <span className="tabular-nums text-muted">{eur(g.savedCents / 100)} / {eur(g.targetCents / 100)}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-panel-2"><div className="h-1.5 rounded bg-good transition-all duration-500" style={{ width: `${pct.toFixed(1)}%` }} /></div>
                <button type="button" className="mt-1 text-xs text-faint underline" onClick={async () => { await deleteGoal(g.id); onChange(); }}>Eliminar</button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function History({ history, onChange, setError }: { history: TransactionRow[]; onChange: () => void; setError: (s: string | null) => void }) {
  const [f, setF] = useState<HistoryFilter>(EMPTY_FILTER);
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("fecha");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const rowsAsRow = useMemo<Row[]>(() => history.map((t) => ({ id: t.id, accountId: t.accountId, date: t.date, description: t.description, amountCents: t.amountCents, category: t.category, balanceCents: t.balanceCents, transferOverride: t.transferOverride })), [history]);
  const autoSet = useMemo(() => detectInternalTransfers(rowsAsRow), [rowsAsRow]);
  const filtered = useMemo(() => sortHistory(filterHistory(history, f), sortKey, dir), [history, f, sortKey, dir]);
  const totals = useMemo(() => totalsOf(filtered), [filtered]);
  const perAccount = useMemo(() => ({ imagin: history.filter((t) => t.accountId === "imagin").length, n26: history.filter((t) => t.accountId === "n26").length }), [history]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = filtered.slice(page * PAGE, page * PAGE + PAGE);

  const setFilter = (patch: Partial<HistoryFilter>) => {
    setF((prev) => ({ ...prev, ...patch }));
    setPage(0);
  };
  const reset = () => {
    setF(EMPTY_FILTER);
    setMinText("");
    setMaxText("");
    setPage(0);
  };

  const tabs: { id: "all" | AccountId; label: string; count: number }[] = [
    { id: "all", label: "Todas", count: history.length },
    ...ACCOUNTS.map((a) => ({ id: a.id, label: a.label, count: perAccount[a.id] })),
  ];

  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Movimientos</h2>
        <div className="flex gap-1 rounded-xl border border-line p-1" role="group" aria-label="Cuenta">
          {tabs.map((t) => (
            <button key={t.id} type="button" aria-pressed={f.account === t.id} onClick={() => setFilter({ account: t.id })} className={`rounded-lg px-3 py-1 text-xs transition-colors ${f.account === t.id ? "bg-accent/15 text-accent" : "text-muted hover:text-fg"}`}>
              {t.label} <span className="text-faint">({t.count})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <input className="input" placeholder="Buscar concepto (p. ej. Mercadona)" value={f.text} onChange={(e) => setFilter({ text: e.target.value })} aria-label="Buscar concepto" />
        <select className="input" value={f.category} onChange={(e) => setFilter({ category: e.target.value })} aria-label="Categoría">
          <option value="all">Todas las categorías</option>
          {Object.entries(CATEGORY_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select className="input" value={f.type} onChange={(e) => setFilter({ type: e.target.value as HistoryFilter["type"] })} aria-label="Tipo">
          <option value="all">Gastos y cobros</option>
          <option value="gasto">Solo gastos</option>
          <option value="cobro">Solo cobros</option>
        </select>
        <div className="flex gap-2">
          <input type="date" className="input" value={f.from} onChange={(e) => setFilter({ from: e.target.value })} aria-label="Desde" />
          <input type="date" className="input" value={f.to} onChange={(e) => setFilter({ to: e.target.value })} aria-label="Hasta" />
        </div>
        <div className="flex gap-2">
          <input className="input" inputMode="decimal" placeholder="Mín. €" value={minText} onChange={(e) => { setMinText(e.target.value); setFilter({ minCents: eurosToCents(e.target.value) }); }} aria-label="Importe mínimo" />
          <input className="input" inputMode="decimal" placeholder="Máx. €" value={maxText} onChange={(e) => { setMaxText(e.target.value); setFilter({ maxCents: eurosToCents(e.target.value) }); }} aria-label="Importe máximo" />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">Ordenar por</span>
          <select className="input w-auto" value={sortKey} onChange={(e) => { setSortKey(e.target.value as SortKey); setPage(0); }} aria-label="Ordenar por">
            <option value="fecha">Fecha</option>
            <option value="importe">Importe</option>
          </select>
          <button type="button" className="btn text-xs" onClick={() => setDir((d) => (d === "desc" ? "asc" : "desc"))}>{dir === "desc" ? "Descendente ↓" : "Ascendente ↑"}</button>
          <button type="button" className="btn text-xs" onClick={reset}>Limpiar filtros</button>
        </div>
        <div className="flex flex-wrap gap-3 text-xs tabular-nums">
          <span>Gastos <b className="text-bad">{eur(-totals.gastosCents / 100)}</b></span>
          <span>Cobros <b className="text-good">{eur(totals.cobrosCents / 100)}</b></span>
          <span>Neto <b>{eur(totals.netoCents / 100)}</b></span>
          <span className="text-muted">{totals.count} movimientos</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-faint">
            <tr><th className="py-2">Fecha</th><th>Cuenta</th><th>Concepto</th><th>Categoría</th><th className="text-right">Gasto</th><th className="text-right">Cobro</th><th className="text-right">Transf. propia</th></tr>
          </thead>
          <tbody>
            {current.map((t) => {
              const own = isOwnTransfer({ id: t.id, accountId: t.accountId, date: t.date, description: t.description, amountCents: t.amountCents, category: t.category, balanceCents: null, transferOverride: t.transferOverride }, autoSet);
              return (
                <tr key={t.id} className="border-t border-line transition-colors hover:bg-panel-2/60">
                  <td className="py-2 tabular-nums">{t.date}</td>
                  <td className="text-muted">{t.accountId}</td>
                  <td className="max-w-[18rem] truncate">{t.description}</td>
                  <td className="text-muted">{CATEGORY_LABEL[t.category] ?? t.category}</td>
                  <td className="text-right tabular-nums text-bad">{t.amountCents < 0 ? formatEur(-t.amountCents) : ""}</td>
                  <td className="text-right tabular-nums text-good">{t.amountCents > 0 ? formatEur(t.amountCents) : ""}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      className={`text-xs underline ${own ? "text-accent" : "text-faint"}`}
                      onClick={async () => {
                        try {
                          await setOwnTransfer(t.id, !own);
                          onChange();
                        } catch {
                          setError("No se pudo guardar el cambio.");
                        }
                      }}
                    >
                      {own ? "Sí · quitar" : "Marcar"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-muted">
        <span>{filtered.length} de {history.length} movimientos</span>
        <div className="flex gap-2">
          <button className="btn text-xs" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</button>
          <span className="self-center">{page + 1} / {pages}</span>
          <button className="btn text-xs" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Siguiente</button>
        </div>
      </div>
    </section>
  );
}

function Imports({ imports, fileIds, onDownload, onAttach }: { imports: ImportRow[]; fileIds: string[]; onDownload: (id: string) => void; onAttach: (id: string, file: File) => void }) {
  if (!imports.length) return null;
  const withFile = new Set(fileIds);
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-sm font-semibold">Importaciones</h2>
      <ul className="divide-y divide-line text-sm">
        {imports.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="truncate">
              {i.fileName} <span className="text-faint">· {ACCOUNTS.find((a) => a.id === i.accountId)?.label} · {new Date(i.createdAt).toLocaleDateString("es-ES")}</span>
            </span>
            <span className="flex flex-wrap items-center gap-3 text-xs text-muted">
              {i.periodFrom ? `${i.periodFrom} → ${i.periodTo}` : "sin periodo"} · +{i.inserted} · {i.duplicates} duplicados · {i.invalid} inválidas
              {i.possibleDiscarded ? ` · ${i.possibleDiscarded} posibles descartados` : ""}
              {withFile.has(i.id) ? (
                <button type="button" className="btn text-xs" onClick={() => onDownload(i.id)}>Descargar original</button>
              ) : (
                <label className="btn cursor-pointer text-xs">
                  Adjuntar archivo
                  <input
                    type="file"
                    accept=".csv,.txt,.xlsx,.xls"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) onAttach(i.id, file);
                    }}
                  />
                </label>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DangerZone({ onDone, setNotice, setError }: { onDone: () => void; setNotice: (s: string | null) => void; setError: (s: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <section className="rounded-2xl border border-bad/30 p-5">
      <button type="button" className="text-sm text-bad underline" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        Eliminar todos los datos financieros de este navegador
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-muted">Se borran movimientos, saldos, presupuestos, objetivos e historial de importaciones. No se puede deshacer. Te recomendamos exportar una copia antes.</p>
          <div className="flex flex-wrap gap-2">
            <input className="input w-48" placeholder='Escribe "BORRAR"' value={text} onChange={(e) => setText(e.target.value)} aria-label="Confirmación" />
            <button
              type="button"
              className="btn-primary bg-bad disabled:opacity-40"
              disabled={text !== "BORRAR"}
              onClick={async () => {
                try {
                  await deleteAllLocal();
                  setText("");
                  setOpen(false);
                  setNotice("Datos financieros locales eliminados.");
                  onDone();
                } catch {
                  setError("No se pudieron borrar los datos.");
                }
              }}
            >
              Borrar todo
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
