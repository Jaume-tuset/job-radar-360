import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { loadNews, NEWS_TOPICS, personalYoutube } from "@/lib/news";
import { RefreshNewsButton } from "./RefreshNewsButton";

export const dynamic = "force-dynamic";

const TOPICS = [{ id: "todo", label: "Todo" }, ...NEWS_TOPICS.map((t) => ({ id: t.id, label: t.label })), { id: "youtube", label: "YouTube" }];

export default async function Noticias({ searchParams }: { searchParams: Promise<{ tema?: string; yt?: string }> }) {
  const { tema, yt } = await searchParams;
  const active = TOPICS.some((t) => t.id === tema) ? tema! : "todo";
  const { sb, user } = await requireUser();
  const [news, youtube] = await Promise.all([loadNews(), personalYoutube(sb, user.id)]);
  const all = [...news.items, ...youtube.items].sort((a, b) => ((b.date ?? "") > (a.date ?? "") ? 1 : -1));
  const failed = [...news.failed, ...youtube.failed];
  const shown = all.filter((i) => active === "todo" || i.topic === active).slice(0, 150);

  return (
    <>
      <PageHeader title="Noticias" desc="Titulares de tus fuentes, sin anuncios. Se actualizan cada 15 minutos.">
        <RefreshNewsButton />
        {youtube.linked ? (
          <span className="chip text-good">YouTube conectado</span>
        ) : (
          <Link href="/api/youtube/connect" className="btn-primary text-xs">Conectar YouTube</Link>
        )}
      </PageHeader>

      {yt === "ok" && <p className="mb-3 text-sm text-good" role="status">YouTube conectado. Tus suscripciones aparecen en esta página.</p>}
      {yt === "error" && <p className="mb-3 text-sm text-bad" role="alert">No se pudo conectar YouTube. Vuelve a intentarlo.</p>}

      <nav aria-label="Temas" className="mb-4 flex gap-2 overflow-x-auto">
        {TOPICS.map((t) => (
          <Link key={t.id} href={`/noticias?tema=${t.id}`} aria-current={active === t.id ? "page" : undefined} className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs transition-colors ${active === t.id ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-fg"}`}>
            {t.label}
          </Link>
        ))}
      </nav>

      {failed.length > 0 && <p className="mb-3 text-xs text-warn">No se pudieron leer: {failed.join(", ")}.</p>}

      {shown.length === 0 ? (
        <p className="card p-6 text-sm text-muted">No hay titulares en este tema todavía.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {shown.map((n) => (
            <li key={n.link} className="p-4 transition-colors hover:bg-panel-2">
              <a href={n.link} target="_blank" rel="noopener noreferrer" className="font-medium leading-snug hover:text-accent">{n.title}</a>
              <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-faint">
                <span>{n.source}</span>
                {n.date && <span>{new Date(n.date).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" })}</span>}
              </div>
              {n.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{n.description}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
