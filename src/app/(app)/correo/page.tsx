import { PageHeader, relDays } from "@/components/ui";
import { fetchRecentMail, type MailCat, type MailRow } from "@/lib/gmail";

export const dynamic = "force-dynamic";

const LABEL: Record<MailCat, string> = {
  importante: "Importantes",
  trabajo: "Trabajo",
  actualizaciones: "Actualizaciones",
  social: "Social",
  ofertas: "Ofertas y novedades",
  otros: "Otros",
};
const ORDER: MailCat[] = ["importante", "trabajo", "actualizaciones", "social", "ofertas", "otros"];

export default async function Correo() {
  let rows: MailRow[] = [];
  let error: string | null = null;
  try {
    rows = await fetchRecentMail(14, 150);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <>
      <PageHeader title="Correo" desc="Tus correos de los últimos 14 días, separados por tipo. Solo lectura: no se envía ni se borra nada." />
      {error && <p className="card mb-4 p-4 text-sm text-bad">No se pudo leer el correo: {error}</p>}
      {!error && !rows.length && <p className="card p-6 text-sm text-muted">No hay correos en los últimos 14 días.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {ORDER.map((cat) => {
          const list = rows.filter((r) => r.category === cat);
          if (!list.length) return null;
          const unread = list.filter((r) => r.unread).length;
          return (
            <section key={cat} className="card p-5">
              <h2 className="mb-2 text-sm font-semibold">
                {LABEL[cat]} <span className="text-faint">({list.length}{unread ? `, ${unread} sin leer` : ""})</span>
              </h2>
              <ul className="divide-y divide-line text-sm">
                {list.slice(0, 12).map((r) => (
                  <li key={r.uid} className="py-2">
                    <div className={`truncate ${r.unread ? "font-semibold" : ""}`}>{r.subject}</div>
                    <div className="truncate text-xs text-muted">{r.from} · {relDays(r.date)}</div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
