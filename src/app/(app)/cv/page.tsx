import { CvEditor } from "@/components/CvEditor";
import { PageHeader } from "@/components/ui";
import { defaultCv, parseCv } from "@/lib/cv";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CvPage() {
  const { sb } = await requireUser();
  const { data } = await sb.from("cv_profiles").select("data").maybeSingle();
  const initial = parseCv(data?.data) ?? defaultCv();
  return (
    <>
      <PageHeader title="Mi CV" desc="Edítalo a la izquierda y mira la vista previa a la derecha. Se guarda privado; para bajarlo en PDF usa Imprimir → Guardar como PDF." />
      <CvEditor initial={initial} />
    </>
  );
}
