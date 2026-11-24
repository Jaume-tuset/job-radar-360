import Link from "next/link";
import { LinesForm, QtyControls, RemoveButton } from "@/components/PantryPanel";
import { PhotoReview } from "@/components/PhotoReview";
import { PageHeader, fmtDate } from "@/components/ui";
import { expiry, shoppingList, type PantryRow } from "@/lib/pantry";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const BADGE: Record<string, [string, string]> = {
  caducado: ["Caducado", "text-bad"],
  pronto: ["Caduca pronto", "text-warn"],
  ok: ["", ""],
  sin_fecha: ["Sin fecha", "text-faint"],
};

function Table({ title, rows, today }: { title: string; rows: PantryRow[]; today: Date }) {
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-sm font-semibold">{title} <span className="text-faint">({rows.length})</span></h2>
      {!rows.length ? (
        <p className="text-sm text-muted">Nada por aquí todavía.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((p) => {
            const st = expiry(p, today);
            const low = Number(p.quantity) < Number(p.min_qty);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                {p.photo_path && (
                  <img src={`/api/nevera/foto?path=${encodeURIComponent(p.photo_path)}`} alt="" className="h-12 w-12 shrink-0 rounded bg-panel-2 object-cover" loading="lazy" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{p.name}{p.brand ? <span className="text-faint"> · {p.brand}</span> : null}</div>
                  <div className="text-xs text-faint">
                    mínimo {Number(p.min_qty)} {p.unit}
                    {p.expires_on ? ` · caduca ${fmtDate(p.expires_on)}` : ""}
                    {p.price != null ? ` · ${Number(p.price).toFixed(2)} €` : ""}
                    {BADGE[st][0] ? <span className={`ml-2 ${BADGE[st][1]}`}>{BADGE[st][0]}</span> : null}
                    {low && <span className="ml-2 text-warn">bajo mínimo</span>}
                  </div>
                </div>
                <QtyControls id={p.id} quantity={Number(p.quantity)} unit={p.unit} />
                <RemoveButton id={p.id} name={p.name} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default async function Nevera() {
  const { sb, user } = await requireUser();
  const { data } = await sb.from("pantry_items").select("id, name, brand, is_fixed, quantity, unit, min_qty, expires_on, price, photo_path").order("name");
  const items = (data ?? []) as PantryRow[];
  const today = new Date();
  const fixed = items.filter((p) => p.is_fixed);
  const variable = items.filter((p) => !p.is_fixed);
  const alerts = items.filter((p) => ["caducado", "pronto"].includes(expiry(p, today)));
  const list = shoppingList(items, today);

  return (
    <>
      <PageHeader title="Nevera y compra" desc="Lo que tienes en casa, cuánto queda y cuándo caduca. La lista de la compra se prepara sola." />

      {!!alerts.length && (
        <div className="mb-4 rounded-xl border border-warn/40 bg-warn/5 p-4 text-sm">
          <b>Atención:</b> {alerts.map((p) => `${p.name} (${expiry(p, today) === "caducado" ? "caducado" : "caduca pronto"})`).join(" · ")}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Table title="Productos fijos" rows={fixed} today={today} />
          <Table title="Productos variables" rows={variable} today={today} />
        </div>

        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="mb-1 text-sm font-semibold">Lista de la compra</h2>
            <p className="mb-3 text-xs text-muted">Agotados, bajo mínimo o caducados. Estimación con el último precio que anotaste.</p>
            {!list.need.length ? (
              <p className="text-sm text-muted">No hace falta comprar nada por ahora.</p>
            ) : (
              <>
                <ul className="space-y-1 text-sm">
                  {list.need.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2">
                      <span>{p.name}</span>
                      <span className="tabular-nums text-muted">{Math.max(0, Number(p.min_qty) - Number(p.quantity)) || 1} {p.unit}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-line pt-3 text-sm">Total aproximado: <b>{list.estimate.toFixed(2)} €</b></p>
              </>
            )}
            <div className="mt-3 flex gap-2">
              <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(["Lista de la compra", ...list.need.map((p) => `- ${p.name}: ${Math.max(0, Number(p.min_qty) - Number(p.quantity)) || 1} ${p.unit}`), `Total aprox.: ${list.estimate.toFixed(2)} €`].join("\n"))}`} download="lista-compra.txt" className="btn text-xs">Descargar (.txt)</a>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-1 text-sm font-semibold">Escanear por foto</h2>
            <p className="mb-3 text-xs text-muted">Haz una foto a la nevera o a la compra. La IA propone los productos, cantidades y caducidades; tú revisas y guardas.</p>
            <PhotoReview userId={user.id} />
          </section>

          <section className="card p-5">
            <h2 className="mb-1 text-sm font-semibold">Añadir varios de una vez</h2>
            <p className="mb-3 text-xs text-muted">Si me pasas una foto de la compra o de la nevera por el chat, te devuelvo las líneas ya listas para pegar aquí.</p>
            <LinesForm />
          </section>

          <p className="text-xs text-faint">¿Un cambio de ajustes? <Link href="/configuracion" className="text-accent">Configuración</Link></p>
        </div>
      </div>
    </>
  );
}
