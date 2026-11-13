import { PreferencesForm } from "@/components/PreferencesForm";
import { RunButton } from "@/components/RunButton";
import { PageHeader } from "@/components/ui";
import { mergePreferences } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const sb = await supabaseServer();
  const { data } = await sb.from("preferences").select("data").maybeSingle();
  const prefs: Preferences = mergePreferences(data?.data as Partial<Preferences> | null);
  return (
    <>
      <PageHeader title="Configuración" desc="Criterios de puntuación, exclusiones y notificaciones.">
        <RunButton />
      </PageHeader>
      <PreferencesForm prefs={prefs} />
    </>
  );
}
