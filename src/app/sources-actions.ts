"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { mergePreferences } from "@/lib/profile";
import { fetchFeed } from "@/lib/sources";
import { requireUser } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

async function ownerPrefs() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  const { data } = await ctx.sb.from("preferences").select("data").eq("user_id", ctx.user.id).maybeSingle();
  const prefs = mergePreferences(data?.data as Partial<Preferences> | null);
  const save = async (p: Preferences) => {
    const { error } = await ctx.sb.from("preferences").upsert({ user_id: ctx.user.id, data: p, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    revalidatePath("/fuentes");
  };
  return { prefs, save };
}

const lines = (s: string) =>
  [...new Set(s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean))].slice(0, 40);

const settingsSchema = z.object({
  extraRegions: z.string().max(500),
  searchTerms: z.string().max(1500),
  nonTechTerms: z.string().max(1500),
  localPlaces: z.string().max(500),
});

export async function saveSourceSettings(_: unknown, form: FormData) {
  try {
    const { prefs, save } = await ownerPrefs();
    const p = settingsSchema.parse({
      extraRegions: form.get("extraRegions") ?? "",
      searchTerms: form.get("searchTerms") ?? "",
      nonTechTerms: form.get("nonTechTerms") ?? "",
      localPlaces: form.get("localPlaces") ?? "",
    });
    const regions = [...form.getAll("regions").map(String), ...lines(p.extraRegions).map((x) => x.toLowerCase())];
    if (!regions.length) return { error: "Elige al menos una región para el remoto." };
    const places = lines(p.localPlaces);
    if (!places.length) return { error: "Indica al menos una localidad." };
    await save({
      ...prefs,
      sourcesEnabled: form.getAll("sourcesEnabled").map(String),
      remoteRegions: [...new Set(regions)],
      searchTerms: lines(p.searchTerms).map((x) => x.toLowerCase()),
      includeNonTech: form.has("includeNonTech"),
      nonTechTerms: lines(p.nonTechTerms).map((x) => x.toLowerCase()),
      localPlaces: places,
      castingProfile: {
        enabled: form.has("castingEnabled"),
        age: z.coerce.number().int().min(16).max(99).parse(form.get("castingAge") ?? prefs.castingProfile.age),
        gender: z.enum(["hombre", "mujer"]).parse(form.get("castingGender") ?? prefs.castingProfile.gender),
        spanish: form.has("castingSpanish"),
      },
    });
    return { ok: "Guardado. Se aplica en la próxima búsqueda." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const feedSchema = z.object({
  name: z.string().trim().min(2).max(60),
  url: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((u) => u.startsWith("https://"), "Solo direcciones https://")
    .refine((u) => !/^https:\/\/(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(u), "Dirección no permitida"),
});

export async function addCustomFeed(_: unknown, form: FormData) {
  try {
    const { prefs, save } = await ownerPrefs();
    const p = feedSchema.safeParse({ name: form.get("name"), url: form.get("url") });
    if (!p.success) return { error: p.error.issues.map((i) => i.message).join(" · ") };
    if (prefs.customFeeds.some((f) => f.url === p.data.url)) return { error: "Ese feed ya está añadido." };
    if (prefs.customFeeds.length >= 20) return { error: "Máximo 20 feeds." };
    let items;
    try {
      items = await fetchFeed(p.data.url);
    } catch (e) {
      return { error: `No se pudo leer como RSS/Atom: ${(e as Error).message}. Comprueba que la dirección es la del feed, no la de la página web.` };
    }
    await save({ ...prefs, customFeeds: [...prefs.customFeeds, { id: crypto.randomUUID().slice(0, 8), name: p.data.name, url: p.data.url, enabled: true }] });
    return { ok: `Feed añadido: ${items.length} entradas encontradas ahora mismo. Se incluirá en la próxima búsqueda.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function toggleCustomFeed(id: string) {
  const { prefs, save } = await ownerPrefs();
  await save({ ...prefs, customFeeds: prefs.customFeeds.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f)) });
}

export async function removeCustomFeed(id: string) {
  const { prefs, save } = await ownerPrefs();
  await save({ ...prefs, customFeeds: prefs.customFeeds.filter((f) => f.id !== id) });
}
