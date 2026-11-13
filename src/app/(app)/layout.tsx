import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { BottomNav, SideNav } from "@/components/Nav";
import { supabaseServer } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1600px]">
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line px-3 py-4 md:flex">
        <Link href="/" className="mb-5 flex items-center gap-2 px-2">
          <Logo />
          <span className="text-sm font-semibold tracking-tight">JOB RADAR 360</span>
        </Link>
        <Suspense>
          <SideNav />
        </Suspense>
        <div className="mt-auto space-y-1 px-1">
          <Link href="/notificaciones" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-muted hover:text-fg">
            Notificaciones
            {!!count && <span className="rounded-full bg-accent-2 px-1.5 text-[11px] font-semibold text-white">{count}</span>}
          </Link>
          <form action={signOut}>
            <button className="w-full rounded-lg px-2 py-1.5 text-left text-sm text-faint hover:text-fg">Cerrar sesión</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-3 backdrop-blur md:hidden">
          <Link href="/" className="flex items-center gap-2">
            <Logo />
            <span className="text-sm font-semibold">JOB RADAR 360</span>
          </Link>
          <Link href="/notificaciones" className="relative text-muted" aria-label="Notificaciones">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 003.4 0" />
            </svg>
            {!!count && <span className="absolute -right-1.5 -top-1 rounded-full bg-accent-2 px-1 text-[10px] font-semibold text-white">{count}</span>}
          </Link>
        </header>
        <main className="px-4 py-5 pb-24 md:px-8 md:py-7 md:pb-10">{children}</main>
      </div>
      <Suspense>
        <BottomNav />
      </Suspense>
    </div>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden>
      <circle cx="16" cy="16" r="14" fill="none" stroke="#5b7cf0" strokeWidth="2" opacity=".5" />
      <circle cx="16" cy="16" r="8" fill="none" stroke="#7c9cff" strokeWidth="2" opacity=".8" />
      <path d="M16 16 L27 9" stroke="#3ecf8e" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2.4" fill="#e7e9ee" />
    </svg>
  );
}
