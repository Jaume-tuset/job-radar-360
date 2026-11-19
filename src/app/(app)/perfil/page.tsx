import Link from "next/link";
import { signOut } from "@/app/actions";
import { PushToggle } from "@/components/PushToggle";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const LINKS = [
  { href: "/configuracion", title: "Criterios y puntuación", desc: "Distancia, salarios objetivo, exclusiones y avisos." },
  { href: "/fuentes", title: "Fuentes de búsqueda", desc: "Qué portales se consultan y desde qué países." },
  { href: "/historial", title: "Historial de búsquedas", desc: "Cada ejecución y sus resultados." },
  { href: "/cv", title: "Mi CV y documentos", desc: "Tu currículum, cartas, certificados y análisis profesional." },
];

export default async function Perfil() {
  const { user } = await requireUser();
  return (
    <>
      <PageHeader title="Perfil y ajustes" desc="Tu cuenta y los ajustes de la aplicación. Tu currículum está en Mi CV." />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Cuenta</h2>
          <p className="text-sm text-muted">Sesión iniciada como <span className="text-fg">{user.email}</span>.</p>
          <form action={signOut} className="mt-3">
            <button className="btn">Cerrar sesión</button>
          </form>
        </section>
        <section className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Avisos en este dispositivo</h2>
          <p className="mb-3 text-sm text-muted">Activa las notificaciones push en el móvil o el ordenador donde uses la app.</p>
          <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
        </section>
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-2 text-sm font-semibold">Ajustes de la aplicación</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-lg border border-line p-3 transition hover:border-accent/50">
                <div className="text-sm font-medium">{l.title}</div>
                <div className="text-xs text-muted">{l.desc}</div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
