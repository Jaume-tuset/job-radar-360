import { unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchFeed, type FeedItem } from "./sources";
import { accessTokenFor, decryptToken, subscribedChannelIds } from "./youtube";

/** Temas y fuentes RSS públicas. Sin anuncios: solo se lee el contenido del feed. */
export const NEWS_TOPICS = [
  {
    id: "actualidad",
    label: "Actualidad",
    feeds: [
      { name: "BBC Mundo", url: "https://feeds.bbci.co.uk/mundo/rss.xml" },
      { name: "El País", url: "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada" },
    ],
  },
  {
    id: "tecnologia",
    label: "Tecnología e IA",
    feeds: [
      { name: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
      { name: "Hacker News · Claude", url: "https://hnrss.org/newest?q=Claude" },
    ],
  },
  { id: "juegos", label: "Juegos", feeds: [{ name: "Eurogamer", url: "https://www.eurogamer.net/feed" }] },
  { id: "cine", label: "Cine", feeds: [{ name: "Variety", url: "https://variety.com/feed/" }] },
] as const;

/** Cine: solo estrenos de películas o series y todo lo de Disney. */
const CINE_RE = /estren|pel[ií]cula|serie|temporada|tr[aá]iler|disney|pixar|marvel|star wars|streaming|hulu/i;

/**
 * Canales de YouTube a vigilar (id del canal, empieza por UC). YouTube publica un feed por canal sin clave de API.
 * Rellena esta lista con los canales que quieras seguir.
 */
export const YOUTUBE_CHANNELS: { name: string; channelId: string }[] = [];

export interface NewsItem extends FeedItem {
  source: string;
  topic: string;
}

export interface NewsResult {
  items: NewsItem[];
  failed: string[];
}

async function load(): Promise<NewsResult> {
  const jobs = [
    ...NEWS_TOPICS.flatMap((t) => t.feeds.map((f) => ({ topic: t.id, name: f.name, url: f.url }))),
    ...YOUTUBE_CHANNELS.map((c) => ({ topic: "youtube", name: `YouTube · ${c.name}`, url: `https://www.youtube.com/feeds/videos.xml?channel_id=${c.channelId}` })),
  ];
  const results = await Promise.allSettled(jobs.map((j) => fetchFeed(j.url)));
  const items: NewsItem[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    const j = jobs[i];
    if (r.status === "rejected") return failed.push(j.name);
    for (const it of r.value.slice(0, 25)) {
      if (j.topic === "cine" && !CINE_RE.test(`${it.title} ${it.description}`)) continue;
      items.push({ ...it, source: j.name, topic: j.topic });
    }
  });
  // Un mismo enlace puede llegar por dos fuentes: se conserva una vez.
  const byLink = new Map(items.map((x) => [x.link, x]));
  const unique = [...byLink.values()].sort((a, b) => ((b.date ?? "") > (a.date ?? "") ? 1 : -1));
  return { items: unique, failed };
}

/** Caché de 15 minutos: abrir la página varias veces no vuelve a pedir todos los feeds. */
export const loadNews = unstable_cache(load, ["news-feeds"], { revalidate: 900, tags: ["news-feeds"] });

export const youtubeTag = (userId: string) => `youtube-personal:${userId}`;

/**
 * Vídeos nuevos de los canales a los que estás suscrito en tu cuenta de YouTube.
 * linked:false si no has conectado la cuenta. Caché por usuario, para no mezclar cuentas.
 */
export function personalYoutube(sb: SupabaseClient, userId: string): Promise<{ linked: boolean; items: NewsItem[]; failed: string[] }> {
  return unstable_cache(
    async () => {
      const { data } = await sb.from("youtube_links").select("refresh_token_enc").eq("user_id", userId).maybeSingle();
      if (!data) return { linked: false, items: [], failed: [] };
      try {
        const access = await accessTokenFor(decryptToken(data.refresh_token_enc as string));
        const channels = await subscribedChannelIds(access);
        const results = await Promise.allSettled(channels.slice(0, 80).map((id) => fetchFeed(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`)));
        const items: NewsItem[] = results.flatMap((r) => (r.status === "fulfilled" ? r.value.slice(0, 10).map((it) => ({ ...it, source: "YouTube", topic: "youtube" })) : []));
        return { linked: true, items, failed: [] };
      } catch (e) {
        // El motivo real (p. ej. "YouTube respondió 403") va al log del servidor; en pantalla solo el aviso genérico.
        console.error("[youtube] fallo al leer suscripciones:", e instanceof Error ? e.message : e);
        return { linked: true, items: [], failed: ["YouTube (vuelve a conectar la cuenta)"] };
      }
    },
    ["youtube-personal", userId],
    { revalidate: 900, tags: [youtubeTag(userId)] },
  )();
}
