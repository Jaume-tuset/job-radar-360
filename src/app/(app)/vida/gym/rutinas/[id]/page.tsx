import Link from "next/link";
import { notFound } from "next/navigation";
import { RoutineEditor, type RoutineDraft } from "@/components/gym/RoutineEditor";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const str = (v: number | string | null | undefined) => (v == null ? "" : String(v));

export default async function EditarRutina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sb } = await requireUser();
  const [{ data: routine }, { data: days }, { data: library }] = await Promise.all([
    sb.from("routines").select("id, name, description").eq("id", id).maybeSingle(),
    sb
      .from("routine_days")
      .select("id, name, position, routine_exercises(id, exercise_id, exercise_name, primary_muscle, position, target_sets, target_reps_min, target_reps_max, target_weight_kg, target_rir, rest_seconds, notes)")
      .eq("routine_id", id)
      .order("position"),
    sb.from("exercises").select("id, name, primary_muscle").eq("archived", false).order("name"),
  ]);
  if (!routine) notFound();

  const draft: RoutineDraft = {
    name: routine.name,
    description: routine.description ?? "",
    days: (days ?? []).map((d) => ({
      key: d.id,
      name: d.name,
      exercises: [...((d.routine_exercises as unknown as Array<Record<string, unknown>>) ?? [])]
        .sort((a, b) => Number(a.position) - Number(b.position))
        .map((e) => ({
          key: e.id as string,
          exerciseId: (e.exercise_id as string | null) ?? null,
          exerciseName: e.exercise_name as string,
          primaryMuscle: e.primary_muscle as string,
          targetSets: str(e.target_sets as number),
          targetRepsMin: str(e.target_reps_min as number),
          targetRepsMax: str(e.target_reps_max as number),
          targetWeightKg: str(e.target_weight_kg as number | null),
          targetRir: str(e.target_rir as number | null),
          restSeconds: str(e.rest_seconds as number),
          notes: (e.notes as string | null) ?? "",
        })),
    })),
  };

  return (
    <>
      <div className="mb-2 text-xs text-faint"><Link href="/vida/gym/rutinas" className="underline">← Mis rutinas</Link></div>
      <PageHeader title={routine.name} desc="Ajusta días, ejercicios y objetivos. Arrastra los ejercicios para cambiar el orden." />
      <RoutineEditor routineId={id} initial={draft} library={(library ?? []) as { id: string; name: string; primary_muscle: string }[]} />
    </>
  );
}
