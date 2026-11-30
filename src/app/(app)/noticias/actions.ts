"use server";

import { updateTag } from "next/cache";
import { youtubeTag } from "@/lib/news";
import { requireUser } from "@/lib/supabase/server";

/** Borra la caché de noticias y de YouTube para que la siguiente lectura vuelva a pedir los feeds. */
export async function refreshNews() {
  const { user } = await requireUser();
  updateTag("news-feeds");
  updateTag(youtubeTag(user.id));
}
