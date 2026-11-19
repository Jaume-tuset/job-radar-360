import { HealthPanel, type HealthRow } from "@/components/HealthPanel";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Salud() {
  const { sb, user } = await requireUser();
  const { data } = await sb.from("health_records").select("id, kind, title, event_date, file_name, mime_type, size_bytes, notes, created_at").order("event_date", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
  return (
    <>
      <PageHeader title="Salud" desc="Tus analíticas, revisiones, lesiones y pruebas de imagen, guardados en privado." />
      <p className="mb-4 rounded-lg border border-line bg-panel-2/40 p-3 text-xs text-muted">
        Esto es un archivo personal. No sustituye a tu médico: ante cualquier duda, consúltalo. Si quieres que te ayude a entender un resultado, pásame el archivo en el chat y te explico lo que significa.
      </p>
      <HealthPanel userId={user.id} rows={(data ?? []) as HealthRow[]} />
    </>
  );
}
