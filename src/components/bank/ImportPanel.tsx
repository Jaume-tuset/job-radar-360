"use client";

import { useState } from "react";
import { ACCOUNTS, FIELDS, FIELD_LABEL, formatEur, type AccountId, type Field, type ParsedTransaction } from "@/lib/bank/model";
import { readBankFile, type Columns, type Rows } from "@/lib/bank/table";
import { analyzeRows, PARSERS, reparseWithMapping, type ParseReport } from "@/lib/bank/parsers";
import { commitImport, previewImport } from "@/lib/bank/store";
import type { ImportPlan, NewTransaction } from "@/lib/bank/dedupe";
import { cellText } from "@/lib/bank/table";

interface Active {
  bank: AccountId;
  file: File;
  fileName: string;
  format: "csv" | "xlsx";
  rows: Rows;
  parserId: AccountId;
  report: ParseReport;
  detected: AccountId | null;
  mismatch: boolean;
  headerRow: number; // 0-based
  columns: Columns;
}

interface Preview {
  plan: ImportPlan;
  rows: NewTransaction[];
  /** Posibles duplicados que el usuario ha decidido descartar (por fila de origen). */
  discardPossible: Set<number>;
}

const STEPS = ["Banco", "Archivo", "Formato", "Revisión", "Duplicados", "Confirmar"];

export function ImportPanel({ onImported }: { onImported: () => void }) {
  const [active, setActive] = useState<Active | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState<AccountId | null>(null);
  const [showMapping, setShowMapping] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [step, setStep] = useState(0);
  // Archivos pendientes de revisar (al confirmar uno, sigue el siguiente).
  const [queue, setQueue] = useState<{ bank: AccountId; file: File }[]>([]);

  async function handleFile(bank: AccountId, file: File) {
    setMsg(null);
    setBusy(true);
    try {
      const { kind, rows } = await readBankFile(file);
      if (!rows.length) throw new Error("El archivo está vacío.");
      const res = analyzeRows(rows, bank);
      const headerRow = res.report.headerRow ?? 0;
      const next: Active = {
        bank,
        file,
        fileName: file.name,
        format: kind,
        rows,
        parserId: res.parserId,
        report: res.report,
        detected: res.detected,
        mismatch: res.mismatch,
        headerRow,
        columns: res.report.columns,
      };
      setActive(next);
      setShowMapping(res.report.missing.length > 0);
      setStep(res.report.missing.length ? 2 : 3);
      if (!res.report.missing.length) await buildPreview(next, res.report.transactions);
      else setPreview(null);
    } catch (e) {
      setActive(null);
      setPreview(null);
      setMsg({ error: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function buildPreview(a: Active, txs: ParsedTransaction[]) {
    const { rows, plan } = await previewImport(a.parserId, txs);
    setPreview({ plan, rows, discardPossible: new Set() });
    setStep(4);
  }

  async function applyMapping() {
    if (!active) return;
    const report = reparseWithMapping(active.rows, active.parserId, active.headerRow, active.columns);
    const next = { ...active, report };
    setActive(next);
    if (report.missing.length) {
      setPreview(null);
      setMsg({ error: `Faltan campos obligatorios: ${report.missing.map((f) => FIELD_LABEL[f]).join(", ")}.` });
      return;
    }
    setMsg(null);
    setBusy(true);
    try {
      await buildPreview(next, report.transactions);
      setShowMapping(false);
    } finally {
      setBusy(false);
    }
  }

  function handleFiles(bank: AccountId, files: File[]) {
    if (!files.length) return;
    setQueue(files.slice(1).map((file) => ({ bank, file })));
    handleFile(bank, files[0]);
  }

  function reset() {
    setQueue([]);
    setActive(null);
    setPreview(null);
    setStep(0);
    setShowMapping(false);
  }

  async function confirm() {
    if (!active || !preview) return;
    setBusy(true);
    setMsg(null);
    try {
      const possibleRows = new Set(preview.plan.possible.map((p) => p.incoming.sourceRow));
      const toInsert = preview.plan.insert.filter((r) => !preview.discardPossible.has(r.sourceRow));
      const discarded = [...possibleRows].filter((r) => preview.discardPossible.has(r)).length;
      const dates = active.report.period;
      const rec = await commitImport({
        accountId: active.parserId,
        fileName: active.fileName,
        file: active.file,
        format: active.format,
        read: active.report.transactions.length,
        invalid: active.report.invalid.length,
        toInsert,
        duplicates: preview.plan.duplicates.length,
        possibleKept: possibleRows.size - discarded,
        possibleDiscarded: discarded,
        periodFrom: dates?.from ?? null,
        periodTo: dates?.to ?? null,
      });
      setMsg({ ok: `Importados ${rec.inserted} movimientos de ${ACCOUNTS.find((a) => a.id === active.parserId)?.label}. ${rec.duplicates} ya estaban y no se duplicaron.` });
      const [next, ...rest] = queue;
      reset();
      if (next) {
        setQueue(rest);
        handleFile(next.bank, next.file);
      }
      onImported();
    } catch (e) {
      setMsg({ error: `No se pudo guardar: ${(e as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  const insertCount = preview ? preview.plan.insert.filter((r) => !preview.discardPossible.has(r.sourceRow)).length : 0;

  return (
    <section className="space-y-4">
      <ol className="flex flex-wrap gap-2 text-xs text-faint" aria-label="Pasos de importación">
        {STEPS.map((s, i) => (
          <li key={s} className={`rounded-full px-3 py-1 transition-colors ${i <= step ? "bg-accent/15 text-accent" : "bg-panel-2"}`}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      <div className="grid gap-4 md:grid-cols-2">
        {ACCOUNTS.map((acc) => {
          const isOver = dragOver === acc.id;
          return (
            <label
              key={acc.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(acc.id);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                handleFiles(acc.id, Array.from(e.dataTransfer.files ?? []));
              }}
              className={`group relative cursor-pointer rounded-2xl border p-5 transition-all duration-200 ${
                isOver ? "scale-[1.01] border-accent bg-accent/10" : "border-line bg-panel hover:border-line-2 hover:bg-panel-2"
              }`}
            >
              <input
                type="file"
                accept=".csv,.txt,.xlsx,.xls"
                multiple
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  handleFiles(acc.id, Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-faint">{acc.bank}</div>
                  <div className="mt-1 text-lg font-semibold">{acc.label}</div>
                </div>
                <span className="rounded-full bg-panel-2 px-3 py-1 text-xs text-muted group-hover:text-fg">Importar extracto</span>
              </div>
              <p className="mt-4 text-sm text-muted">
                {isOver ? "Suelta el archivo para importarlo" : "Arrastra aquí el CSV o Excel, o haz clic para elegirlo desde tu ordenador."}
              </p>
              {busy && active?.bank === acc.id && <p className="mt-2 text-xs text-accent">Leyendo archivo…</p>}
            </label>
          );
        })}
      </div>

      {queue.length > 0 && <p className="text-xs text-muted">Quedan {queue.length} archivo(s) por revisar, en cola.</p>}
      {msg?.error && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad transition-opacity">{msg.error}</p>}
      {msg?.ok && <p className="rounded-xl border border-good/40 bg-good/10 p-3 text-sm text-good transition-opacity">{msg.ok}</p>}

      {active && (
        <div className="card space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">{active.fileName}</div>
              <div className="text-xs text-muted">
                {active.format.toUpperCase()} · {PARSERS[active.parserId].label} ·{" "}
                {active.report.period ? `Periodo ${active.report.period.from} → ${active.report.period.to}` : "Sin periodo reconocido"}
              </div>
              <div className="mt-1 text-xs text-muted">
                Formato detectado:{" "}
                {active.detected ? (
                  <span className="text-good">{PARSERS[active.detected].label}</span>
                ) : (
                  <span className="text-warn">no reconocido, revisa el mapeo</span>
                )}
              </div>
            </div>
            <button type="button" className="btn text-xs" onClick={reset}>Cancelar</button>
          </div>

          {active.mismatch && (
            <p className="rounded-lg bg-warn/10 p-3 text-xs text-warn">
              El archivo parece de {PARSERS[active.detected!].label}, pero lo estás importando en {PARSERS[active.parserId].label}. Si no es correcto, cancela y suéltalo en la otra tarjeta.
            </p>
          )}

          {active.report.invalid.length > 0 && (
            <details className="rounded-lg border border-line p-3 text-xs">
              <summary className="cursor-pointer text-warn">{active.report.invalid.length} filas no válidas (no se importan)</summary>
              <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-muted">
                {active.report.invalid.slice(0, 200).map((i) => (
                  <li key={i.row}>Fila {i.row}: {i.reason}</li>
                ))}
              </ul>
            </details>
          )}

          {(showMapping || active.report.missing.length > 0) && (
            <MappingEditor
              active={active}
              onChange={(a) => setActive(a)}
              onApply={applyMapping}
              busy={busy}
            />
          )}

          {preview && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Válidos" value={active.report.transactions.length} />
                <Stat label="Nuevos" value={preview.plan.insert.length - preview.plan.possible.length} tone="good" />
                <Stat label="Duplicados exactos" value={preview.plan.duplicates.length} tone="muted" />
                <Stat label="Posibles duplicados" value={preview.plan.possible.length} tone="warn" />
              </div>

              {preview.plan.possible.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Revisa los posibles duplicados</h3>
                  <p className="text-xs text-muted">Tienen la misma cuenta, fecha e importe que un movimiento guardado, pero distinto concepto. Están marcados para importar; desmarca los que sean repetidos.</p>
                  <ul className="divide-y divide-line rounded-xl border border-line">
                    {preview.plan.possible.map((p) => {
                      const discard = preview.discardPossible.has(p.incoming.sourceRow);
                      return (
                        <li key={p.incoming.sourceRow} className="flex flex-wrap items-center gap-3 p-3 text-sm transition-colors">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--color-accent)]"
                            checked={!discard}
                            onChange={() =>
                              setPreview((cur) => {
                                if (!cur) return cur;
                                const s = new Set(cur.discardPossible);
                                if (s.has(p.incoming.sourceRow)) s.delete(p.incoming.sourceRow);
                                else s.add(p.incoming.sourceRow);
                                return { ...cur, discardPossible: s };
                              })
                            }
                            aria-label="Importar este movimiento"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{p.incoming.description}</div>
                            <div className="text-xs text-faint">Ya guardado: {p.match.description} · {p.match.date}</div>
                          </div>
                          <span className="tabular-nums">{formatEur(p.incoming.amountCents)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-faint">
                    <tr>
                      <th className="py-2">Fecha</th>
                      <th>Concepto</th>
                      <th className="text-right">Importe</th>
                      <th className="text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {active.report.transactions.slice(0, 30).map((t) => {
                      const dup = preview.plan.duplicates.some((d) => d.incoming.sourceRow === t.sourceRow);
                      const pos = preview.plan.possible.some((d) => d.incoming.sourceRow === t.sourceRow);
                      return (
                        <tr key={t.sourceRow} className="border-t border-line transition-colors">
                          <td className="py-2 tabular-nums">{t.date}</td>
                          <td className="max-w-[16rem] truncate">{t.description}</td>
                          <td className={`text-right tabular-nums ${t.amountCents < 0 ? "text-fg" : "text-good"}`}>{formatEur(t.amountCents)}</td>
                          <td className="text-right text-xs">
                            {dup ? <span className="text-faint">duplicado</span> : pos ? <span className="text-warn">revisar</span> : <span className="text-good">nuevo</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {active.report.transactions.length > 30 && <p className="mt-2 text-xs text-faint">Mostrando 30 de {active.report.transactions.length}.</p>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-sm text-muted">Se importarán <b className="text-fg">{insertCount}</b> movimientos. Los duplicados exactos se descartan.</p>
                {insertCount === 0 && <p className="text-xs text-warn">No hay movimientos nuevos: todos ya estaban guardados.</p>}
                <button type="button" className="btn-primary" disabled={busy || insertCount === 0} onClick={confirm}>
                  {busy ? "Guardando…" : "Confirmar importación"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "good" | "warn" | "muted" }) {
  const color = tone === "good" ? "text-good" : tone === "warn" ? "text-warn" : tone === "muted" ? "text-muted" : "text-fg";
  return (
    <div className="rounded-xl bg-panel-2 p-3 transition-colors">
      <div className="text-xs text-faint">{label}</div>
      <div className={`mt-1 text-xl font-semibold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

function MappingEditor({ active, onChange, onApply, busy }: { active: Active; onChange: (a: Active) => void; onApply: () => void; busy: boolean }) {
  const headers = active.rows[active.headerRow]?.map(cellText) ?? [];
  const fields: Field[] = ["date", "valueDate", "description", "payee", "amount", "balance", "reference", "currency"];
  const required = PARSERS[active.parserId].required;
  return (
    <div className="space-y-3 rounded-xl border border-line p-4">
      <div>
        <h3 className="text-sm font-semibold">Mapeo de columnas</h3>
        <p className="text-xs text-muted">Si el banco ha cambiado los nombres de las columnas, asigna cada campo a su columna. Los obligatorios son: {required.map((f) => FIELD_LABEL[f]).join(", ")}.</p>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted">
        Fila de cabecera
        <input
          type="number"
          min={1}
          max={active.rows.length}
          value={active.headerRow + 1}
          onChange={(e) => onChange({ ...active, headerRow: Math.max(0, Number(e.target.value) - 1) })}
          className="input w-24"
        />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        {fields.map((f) => (
          <label key={f} className="text-xs text-muted">
            {FIELD_LABEL[f]}
            {required.includes(f) && <span className="text-bad"> *</span>}
            <select
              className="input mt-1 w-full"
              value={active.columns[f] ?? ""}
              onChange={(e) => {
                const cols = { ...active.columns };
                if (e.target.value === "") delete cols[f];
                else cols[f] = Number(e.target.value);
                onChange({ ...active, columns: cols });
              }}
            >
              <option value="">— No usar —</option>
              {headers.map((h, i) => (
                <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <button type="button" className="btn-primary" onClick={onApply} disabled={busy}>Aplicar mapeo</button>
    </div>
  );
}
