"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exclusionReason } from "@/lib/classify";
import { env } from "@/lib/env";
import { ownerContext, toRow } from "@/lib/pipeline";
import { mergePreferences } from "@/lib/profile";
import { normalizeAndScore } from "@/lib/scoring";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireUser, supabaseServer } from "@/lib/supabase/server";
import type { Preferences, RawOffer } from "@/lib/types";

const STATUSES = ["pendiente", "favorita", "enviada", "entrevista", "rechazada", "descartada", "contratado"] as const;

async function requireOwner() {
  const ctx = await requireUser();
  if (ctx.user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) throw new Error("Sin permiso");
  return ctx;
}

export async function signIn(_: unknown, form: FormData) {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(8) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Email o contraseña no válidos" };
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Credenciales incorrectas" };
  redirect("/");
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/login");
}

export async function setOfferStatus(offerId: string, status: (typeof STATUSES)[number], note?: string) {
  const { sb, user } = await requireOwner();
  const p = z.object({ offerId: z.string().uuid(), status: z.enum(STATUSES), note: z.string().max(2000).optional() }).parse({ offerId, status, note });
  const { error } = await sb.from("user_offers").upsert(
    {
      user_id: user.id,
      offer_id: p.offerId,
      status: p.status,
      ...(p.status === "favorita" ? { favorite: true } : {}),
      ...(p.status === "enviada" ? { applied_at: new Date().toISOString() } : {}),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,offer_id" },
  );
  if (error) throw new Error(error.message);
  await sb.from("application_events").insert({ user_id: user.id, offer_id: p.offerId, status: p.status, note: p.note ?? null });
  revalidatePath("/", "layout");
}

export async function toggleFavorite(offerId: string, favorite: boolean) {
  const { sb, user } = await requireOwner();
  z.string().uuid().parse(offerId);
  const { data: existing } = await sb.from("user_offers").select("status").eq("user_id", user.id).eq("offer_id", offerId).maybeSingle();
  await sb.from("user_offers").upsert(
    { user_id: user.id, offer_id: offerId, favorite, status: existing?.status ?? (favorite ? "favorita" : "pendiente"), updated_at: new Date().toISOString() },
    { onConflict: "user_id,offer_id" },
  );
  revalidatePath("/", "layout");
}

export async function saveNotes(offerId: string, notes: string, nextStep: string, nextStepAt: string) {
  const { sb, user } = await requireOwner();
  const p = z.object({ offerId: z.string().uuid(), notes: z.string().max(5000), nextStep: z.string().max(300), nextStepAt: z.string().max(30) }).parse({ offerId, notes, nextStep, nextStepAt });
  const { data: existing } = await sb.from("user_offers").select("status").eq("user_id", user.id).eq("offer_id", offerId).maybeSingle();
  await sb.from("user_offers").upsert(
    { user_id: user.id, offer_id: p.offerId, status: existing?.status ?? "pendiente", notes: p.notes, next_step: p.nextStep || null, next_step_at: p.nextStepAt ? new Date(p.nextStepAt).toISOString() : null, updated_at: new Date().toISOString() },
    { onConflict: "user_id,offer_id" },
  );
  revalidatePath(`/ofertas/${offerId}`);
}

const manualSchema = z.object({
  url: z.string().url().refine((u) => /^https?:\/\//.test(u), "URL no válida"),
  title: z.string().min(3).max(300),
  company: z.string().min(1).max(200),
  sourceName: z.string().min(2).max(60),
  city: z.string().max(120).optional().default(""),
  modality: z.enum(["presencial", "remoto", "hibrido", "no_verificado"]),
  jobType: z.string().max(80).optional().default(""),
  salaryMin: z.coerce.number().min(0).max(1_000_000).optional(),
  salaryMax: z.coerce.number().min(0).max(1_000_000).optional(),
  salaryPeriod: z.enum(["anual", "mensual", "hora", ""]).optional().default(""),
  description: z.string().max(20000).optional().default(""),
  publishedAt: z.string().max(30).optional().default(""),
});

/** Alta manual (LinkedIn, Indeed, Tecnoempleo...): sin scraping; los datos los pega el usuario y se puntúan igual. */
export async function addManualOffer(_: unknown, form: FormData) {
  const { user } = await requireOwner();
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => v !== ""));
  const parsed = manualSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const d = parsed.data;
  const admin = supabaseAdmin();
  const { prefs } = await ownerContext(admin);
  const rawOffer: RawOffer = {
    sourceId: "manual",
    externalId: d.url,
    title: d.title,
    company: d.company,
    city: d.city || null,
    province: null,
    country: d.modality === "remoto" ? null : "España",
    lat: null,
    lon: null,
    sourceRemote: d.modality === "remoto" ? true : d.modality === "no_verificado" ? null : false,
    remoteRegion: d.modality === "remoto" ? "Spain" : null,
    jobType: [d.jobType, d.modality === "hibrido" ? "híbrido" : ""].filter(Boolean).join(" ") || null,
    contractType: null,
    salaryMin: d.salaryMin ?? null,
    salaryMax: d.salaryMax ?? d.salaryMin ?? null,
    salaryPeriod: d.salaryMin && d.salaryPeriod ? d.salaryPeriod : null,
    salaryCurrency: d.salaryMin ? "EUR" : null,
    salaryIsEstimate: false,
    salaryText: null,
    tags: [d.sourceName],
    description: d.description,
    url: d.url,
    publishedAt: d.publishedAt ? new Date(d.publishedAt).toISOString() : null,
  };
  const excl = exclusionReason(rawOffer, prefs);
  const { offer, rejected } = normalizeAndScore(rawOffer, { ...prefs, minScoreToStore: 0 });
  if (!offer) return { error: `No se guarda: ${rejected}` };
  if (d.modality !== "no_verificado") offer.modality = d.modality;
  const { data, error } = await admin
    .from("offers")
    .upsert({ ...toRow(offer), last_verified_at: new Date().toISOString() }, { onConflict: "source_id,external_id" })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await admin.from("offer_history").insert({ offer_id: data.id, event: "detectada", new_value: `Alta manual (${d.sourceName})` });
  await admin.from("user_offers").upsert({ user_id: user.id, offer_id: data.id, status: "pendiente" }, { onConflict: "user_id,offer_id", ignoreDuplicates: true });
  revalidatePath("/", "layout");
  return { ok: true, id: data.id as string, warning: excl ? `Atención: ${excl}` : null };
}

const prefsSchema = z.object({
  maxDistanceKm: z.coerce.number().int().min(5).max(300),
  minSalaryAnnual: z.coerce.number().int().min(0).max(200000),
  minMonthlyExtra: z.coerce.number().int().min(0).max(10000),
  salaryAlertAnnual: z.coerce.number().int().min(0).max(300000),
  minScoreToStore: z.coerce.number().int().min(0).max(90),
  priorityTechs: z.string().max(500),
  excludedCompanies: z.string().max(2000),
  excludedKeywords: z.string().max(2000),
  languages: z.string().max(200),
});

export async function savePreferences(_: unknown, form: FormData) {
  const { sb, user } = await requireOwner();
  const parsed = prefsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const list = (s: string) => s.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  const all = form.getAll.bind(form);
  const { data: cur } = await sb.from("preferences").select("data").eq("user_id", user.id).maybeSingle();
  const prefs: Preferences = {
    ...mergePreferences(cur?.data as Partial<Preferences> | null),
    maxDistanceKm: parsed.data.maxDistanceKm,
    minSalaryAnnual: parsed.data.minSalaryAnnual,
    minMonthlyExtra: parsed.data.minMonthlyExtra,
    salaryAlertAnnual: parsed.data.salaryAlertAnnual,
    minScoreToStore: parsed.data.minScoreToStore,
    priorityTechs: list(parsed.data.priorityTechs),
    excludedCompanies: list(parsed.data.excludedCompanies),
    excludedKeywords: list(parsed.data.excludedKeywords),
    languages: list(parsed.data.languages),
    modalities: all("modalities").map(String) as Preferences["modalities"],
    categories: all("categories").map(String) as Preferences["categories"],
    notify: {
      dailySummary: form.has("n_dailySummary"),
      newOffers: form.has("n_newOffers"),
      highMatch: form.has("n_highMatch"),
      salary: form.has("n_salary"),
      closing: form.has("n_closing"),
      failures: form.has("n_failures"),
      email: form.has("n_email"),
      push: form.has("n_push"),
    },
  };
  const { error } = await sb.from("preferences").upsert({ user_id: user.id, data: prefs, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  revalidatePath("/configuracion");
  return { ok: true };
}

export async function markNotificationsRead() {
  const { sb, user } = await requireOwner();
  await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/", "layout");
}

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, ua: string) {
  const { sb, user } = await requireOwner();
  const p = z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string().min(10), auth: z.string().min(5) }) }).parse(sub);
  await sb.from("push_subscriptions").upsert({ user_id: user.id, endpoint: p.endpoint, p256dh: p.keys.p256dh, auth: p.keys.auth, user_agent: ua.slice(0, 300) }, { onConflict: "endpoint" });
}

/** Marca una notificación concreta como leída (o la vuelve a dejar sin leer). */
export async function setNotificationRead(id: string, read: boolean) {
  const { sb, user } = await requireOwner();
  const uid = z.string().uuid().parse(id);
  await sb.from("notifications").update({ read_at: read ? new Date().toISOString() : null }).eq("id", uid).eq("user_id", user.id);
  revalidatePath("/notificaciones");
  revalidatePath("/", "layout");
}
