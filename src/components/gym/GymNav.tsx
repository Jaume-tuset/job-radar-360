"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/vida/gym", label: "Resumen" },
  { href: "/vida/gym/entrenar", label: "Entrenar" },
  { href: "/vida/gym/calendario", label: "Calendario" },
  { href: "/vida/gym/historial", label: "Historial" },
  { href: "/vida/gym/estadisticas", label: "Estadísticas" },
  { href: "/vida/gym/evolucion", label: "Evolución física" },
  { href: "/vida/gym/rutinas", label: "Mis rutinas" },
  { href: "/vida/gym/ejercicios", label: "Ejercicios" },
  { href: "/vida/gym/registro", label: "Registro rápido" },
];

export function GymNav() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de gimnasio" className="-mx-1 mb-5 flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1">
      {TABS.map((t) => {
        const active = t.href === "/vida/gym" ? path === "/vida/gym" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors ${active ? "bg-panel-2 font-medium text-fg" : "text-muted hover:text-fg"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
