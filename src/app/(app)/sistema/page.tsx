import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const AREAS = [
  { href: "/notificaciones", title: "Notificaciones", desc: "Avisos de búsquedas, ofertas, salarios y fallos." },
  { href: "/historial", title: "Historial de búsquedas", desc: "Cada ejecución: cuántas ofertas revisó y qué fuentes respondieron." },
  { href: "/fuentes", title: "Fuentes", desc: "De dónde se buscan las ofertas, países y feeds." },
  { href: "/configuracion", title: "Configuración", desc: "Criterios de puntuación, exclusiones y avisos." },
];

export default async function Sistema() {
  const sb = await supabaseServer();
  const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return (
    <>
      <PageHeader title="Sistema" desc="Avisos, búsquedas, fuentes y ajustes de la aplicación." />
      <div className="grid gap-4 md:grid-cols-2">
        {AREAS.map((a) => (
          <Link key={a.href} href={a.href} className="card block p-5 transition hover:border-accent/50">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold">{a.title}</h2>
              {a.href === "/notificaciones" && !!count && <span className="rounded-full bg-accent-2 px-2 text-[11px] font-semibold text-white">{count}</span>}
            </div>
            <p className="text-sm text-muted">{a.desc}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
