"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const ITEM_LIST = [
  { href: "/trabajo", label: "Dashboard de trabajo", icon: "M3 7h18v12H3zM9 7V5h6v2" },
  { href: "/salud", label: "Salud", icon: "M12 21s-7-4.5-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.5-9 9-9 9zM12 9v4M10 11h4" },
  { href: "/gym", label: "Gimnasio", icon: "M6 12h12M3 9v6M21 9v6M6 8v8M18 8v8" },
  { href: "/vida", label: "Vida", icon: "M12 21s-7-4.5-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.5-9 9-9 9z" },
  { href: "/objetivos", label: "Objetivos", icon: "M12 22a10 10 0 100-20 10 10 0 000 20zM12 18a6 6 0 100-12 6 6 0 000 12zM12 14a2 2 0 100-4 2 2 0 000 4z" },
  { href: "/sistema", label: "Sistema", icon: "M4 6h16M4 12h16M4 18h16" },
  { href: "/perfil", label: "Perfil y ajustes", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" },
  { href: "/notificaciones", label: "Notificaciones", icon: "M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 003.4 0" },
  { href: "/correo", label: "Correo", icon: "M3 6h18v12H3zM3 7l9 6 9-6" },
  { href: "/finanzas", label: "Finanzas", icon: "M3 20h18M6 16V9M11 16V5M16 16v-4" },
  { href: "/nevera", label: "Nevera y compra", icon: "M6 3h12v18H6zM6 10h12M10 6v1M10 13v2" },
  { href: "/noticias", label: "Noticias", icon: "M4 5h13v14H4zM17 9h3v10a2 2 0 01-2 2M7 9h7M7 13h7M7 16h4" },
  { href: "/redes", label: "Redes sociales", icon: "M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM12 8a4 4 0 100 8 4 4 0 000-8zM17.5 6.5h.01" },
  { href: "/", label: "Inicio", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/ofertas?panel=presencial", label: "Presencial", icon: "M12 21s-7-6.2-7-11a7 7 0 1114 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" },
  { href: "/ofertas?panel=remoto", label: "Remoto", icon: "M3 5h18v11H3zM8 20h8M12 16v4" },
  { href: "/ofertas?panel=hibrido", label: "Híbrido", icon: "M4 20V9l8-5 8 5v11M9 20v-6h6v6" },
  { href: "/ofertas?panel=complementario", label: "Complementario", icon: "M12 3v18M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.8 5 3.5 5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3" },
  { href: "/ofertas?panel=castings", label: "Castings", icon: "M4 8h16v12H4zM4 8l3-4M10 8l3-4M16 8l3-4" },
  { href: "/cv", label: "Mi CV", icon: "M7 3h7l5 5v13H7zM14 3v5h5M9 13h6M9 17h6" },
  { href: "/candidaturas", label: "Candidaturas", icon: "M9 5h6M9 3h6v4H9zM5 5h2v16h10V5h2" },
  { href: "/salarios", label: "Salarios", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/fuentes", label: "Fuentes", icon: "M4 11a9 9 0 019 9M4 4a16 16 0 0116 16M5 19a1 1 0 100-2 1 1 0 000 2z" },
  { href: "/historial", label: "Historial", icon: "M12 7v5l3 2M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5" },
  { href: "/perfil", label: "Perfil", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" },
  { href: "/configuracion", label: "Configuración", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" },
];

/** Menú agrupado: cada grupo tiene un título y sus enlaces (por href). */
const GROUPS: { title: string; hrefs: string[] }[] = [
  { title: "Inicio", hrefs: ["/"] },
  { title: "Vida", hrefs: ["/vida", "/salud", "/gym", "/correo", "/finanzas", "/nevera", "/noticias", "/redes"] },
  { title: "Trabajo", hrefs: ["/trabajo", "/ofertas?panel=presencial", "/ofertas?panel=remoto", "/ofertas?panel=hibrido", "/ofertas?panel=complementario", "/ofertas?panel=castings", "/candidaturas", "/salarios", "/cv"] },
  { title: "Objetivos", hrefs: ["/objetivos"] },
  { title: "Sistema", hrefs: ["/notificaciones", "/perfil", "/historial", "/fuentes", "/configuracion"] },
];

const MOBILE = ["/", "/ofertas?panel=presencial", "/ofertas?panel=remoto", "/ofertas?panel=complementario", "/candidaturas"];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

function useIsActive() {
  const path = usePathname();
  const panel = useSearchParams().get("panel");
  return (href: string) => {
    const [p, q] = href.split("?");
    if (q) return path === p && `panel=${panel}` === q;
    return p === "/" ? path === "/" : path.startsWith(p);
  };
}

/** Menú lateral: menús desplegables con submenús. Se abre solo el que contiene la página actual. */
export function SideNav() {
  const isActive = useIsActive();
  return (
    <nav className="flex flex-col gap-1">
      {GROUPS.map((g) => {
        const items = g.hrefs.map((h) => ITEM_LIST.find((x) => x.href === h)).filter((x): x is (typeof ITEM_LIST)[number] => !!x);
        const open = items.some((i) => isActive(i.href));
        // Apartado con un solo destino (Inicio, Objetivos): enlace directo, sin desplegable.
        if (items.length === 1) {
          const only = items[0];
          return (
            <Link
              key={g.title}
              href={only.href}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${isActive(only.href) ? "bg-accent/15 text-fg shadow-[inset_2px_0_0_var(--color-accent)]" : "text-muted hover:bg-panel-2/60 hover:text-fg"}`}
            >
              <Icon d={only.icon} />
              {only.label}
            </Link>
          );
        }
        return (
          <details key={g.title} open={open} className="group rounded-lg">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-faint hover:bg-panel-2/60 hover:text-fg">
              {g.title}
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
            </summary>
            <div className="ml-2 mt-0.5 flex flex-col gap-0.5 border-l border-line pl-2">
              {items.map((i) => (
                <Link
                  key={i.href}
                  href={i.href}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition ${isActive(i.href) ? "bg-accent/15 font-medium text-fg shadow-[inset_2px_0_0_var(--color-accent)]" : "text-muted hover:bg-panel-2/60 hover:text-fg"}`}
                >
                  <Icon d={i.icon} />
                  {i.label}
                </Link>
              ))}
            </div>
          </details>
        );
      })}
    </nav>
  );
}

/** Barra inferior del móvil: las cinco secciones generales. */
const SECTIONS = [
  { href: "/", label: "Inicio", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/vida", label: "Vida", icon: "M12 21s-7-4.5-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.5-9 9-9 9z" },
  { href: "/trabajo", label: "Trabajo", icon: "M3 7h18v12H3zM9 7V5h6v2" },
  { href: "/objetivos", label: "Objetivos", icon: "M12 22a10 10 0 100-20 10 10 0 000 20zM12 18a6 6 0 100-12 6 6 0 000 12zM12 14a2 2 0 100-4 2 2 0 000 4z" },
  { href: "/sistema", label: "Sistema", icon: "M4 6h16M4 12h16M4 18h16" },
];

export function BottomNav() {
  const isActive = useIsActive();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      {SECTIONS.map((i) => (
        <Link key={i.href} href={i.href} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${isActive(i.href) ? "text-accent" : "text-muted"}`}>
          <Icon d={i.icon} />
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
