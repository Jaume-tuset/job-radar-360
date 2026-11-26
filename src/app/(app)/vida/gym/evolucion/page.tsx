import { BodyPanel, type Measurement, type Photo } from "@/components/gym/BodyPanel";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Evolucion() {
  const { sb, user } = await requireUser();
  const [{ data: measurements, error: mErr }, { data: photos, error: pErr }] = await Promise.all([
    sb.from("body_measurements").select("id, measured_on, weight_kg, height_cm, waist_cm, chest_cm, hip_cm, arm_cm, thigh_cm, notes").eq("user_id", user.id).order("measured_on", { ascending: false }).limit(300),
    sb.from("progress_photos").select("id, taken_on, measurement_id").eq("user_id", user.id).order("taken_on", { ascending: false }).limit(200),
  ]);
  return (
    <>
      <PageHeader title="Evolución física" desc="Peso, altura, medidas y fotos de progreso. Todo es privado." />
      {mErr || pErr ? (
        <p className="card p-6 text-sm text-bad">No se pudo cargar: {(mErr ?? pErr)?.message}</p>
      ) : (
        <BodyPanel userId={user.id} measurements={(measurements ?? []) as Measurement[]} photos={(photos ?? []) as Photo[]} />
      )}
    </>
  );
}
