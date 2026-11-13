import { PreferencesForm } from "@/components/PreferencesForm";
import { RunButton } from "@/components/RunButton";
import { PageHeader } from "@/components/ui";
import { DEFAULT_PREFERENCES } from "@/lib/profile";
import { SOURCES, isConfigured } from "@/lib/sources";
import { supabaseServer } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const sb = await supabaseServer();
  const { data } = await sb.from("preferences").select("data").maybeSingle();
  const stored = (data?.data ?? {}) as Partial<Preferences>;
  const prefs: Preferences = { ...DEFAULT_PREFERENCES, ...stored, notify: { ...DEFAULT_PREFERENCES.notify, ...(stored.notify ?? {}) } };
  const sources = SOURCES.map((s) => ({ id: s.id, name: s.name, configured: isConfigured(s), terms: s.terms }));
  return (
    <>
      <PageHeader title="Configuración" desc="Criterios de búsqueda, fuentes y notificaciones.">
        <RunButton />
      </PageHeader>
      <PreferencesForm prefs={prefs} sources={sources} />
    </>
  );
}
