import { RoutineList, type RoutineItem } from "@/components/gym/RoutineList";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function GymRutinas() {
  const { sb } = await requireUser();
  const { data, error } = await sb
    .from("routines")
    .select("id, name, version_of, archived, updated_at, routine_days(id, routine_exercises(id))")
    .order("updated_at", { ascending: false });
  const routines: RoutineItem[] = (data ?? []).map((r) => {
    const days = (r.routine_days as Array<{ routine_exercises: unknown[] }>) ?? [];
    return {
      id: r.id as string,
      name: r.name as string,
      version_of: (r.version_of as string | null) ?? null,
      archived: !!r.archived,
      days: days.length,
      exercises: days.reduce((s, d) => s + (d.routine_exercises?.length ?? 0), 0),
      updated_at: r.updated_at as string,
    };
  });
  return (
    <>
      <PageHeader title="Mis rutinas" desc="Crea tu plan, duplícalo para probar variantes y edítalo cuando quieras. Tus entrenamientos pasados no cambian." />
      {error ? <p className="card p-6 text-sm text-bad">No se pudieron cargar las rutinas: {error.message}</p> : <RoutineList routines={routines} />}
    </>
  );
}
