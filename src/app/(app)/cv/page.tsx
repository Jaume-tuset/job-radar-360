import { CvEditor } from "@/components/CvEditor";
import { DocumentsPanel, type DocRow } from "@/components/Documents";
import { PageHeader } from "@/components/ui";
import { ProfileInsights } from "@/components/ProfileInsights";
import { defaultCv, parseCv } from "@/lib/cv";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CvPage() {
  const { sb, user } = await requireUser();
  const [{ data }, { data: docs }] = await Promise.all([
    sb.from("cv_profiles").select("data").maybeSingle(),
    sb.from("documents").select("id, kind, title, file_name, mime_type, size_bytes, is_primary, created_at, notes").order("created_at", { ascending: false }),
  ]);
  const initial = parseCv(data?.data) ?? defaultCv();
  return (
    <>
      <PageHeader title="Mi CV" desc="Edítalo a la izquierda y mira la vista previa a la derecha. Se guarda privado; para bajarlo en PDF usa Imprimir → Guardar como PDF." />
      <CvEditor initial={initial} />
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold">Documentos</h2>
        <DocumentsPanel userId={user.id} docs={(docs ?? []) as DocRow[]} />
      </section>
      <ProfileInsights />
    </>
  );
}
