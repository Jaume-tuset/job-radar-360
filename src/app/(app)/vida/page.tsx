import Link from "next/link";
import { PageHeader } from "@/components/ui";

const AREAS = [
  { href: "/gym", title: "Gimnasio", desc: "Anota ejercicios, series, repeticiones y peso para ver tu progreso." },
  { href: "/salud", title: "Salud", desc: "Analíticas, revisiones, lesiones y pruebas de imagen, en privado." },
  { href: "/correo", title: "Correo", desc: "Correos sin contestar y borradores de respuesta." },
  { href: "/finanzas", title: "Finanzas", desc: "Tus dos cuentas a partir de los extractos que subas." },
  { href: "/nevera", title: "Nevera y compra", desc: "Productos, cantidades, caducidades y lista de la compra." },
  { href: "/redes", title: "Redes sociales", desc: "Comentarios, mensajes y publicaciones de Instagram." },
];

export default function Vida() {
  return (
    <>
      <PageHeader title="Vida" desc="Lo del día a día: correo, dinero, casa y redes." />
      <div className="grid gap-4 md:grid-cols-2">
        {AREAS.map((a) => (
          <Link key={a.href} href={a.href} className="card block p-5 transition hover:border-accent/50">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold">{a.title}</h2>
              <span className={`chip ${["/salud", "/gym", "/correo"].includes(a.href) ? "text-good" : "text-warn"}`}>{["/salud", "/gym", "/correo"].includes(a.href) ? "disponible" : "pendiente de activar"}</span>
            </div>
            <p className="text-sm text-muted">{a.desc}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
