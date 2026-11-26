import { ExerciseLibrary, type ExerciseItem } from "@/components/gym/ExerciseLibrary";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function GymEjercicios() {
  const { sb, user } = await requireUser();
  const [{ data: exercises, error }, { data: favs }] = await Promise.all([
    sb
      .from("exercises")
      .select("id, name, primary_muscle, secondary_muscles, equipment, instructions, technical_notes, video_url, default_rest_seconds, default_rep_min, default_rep_max, user_id")
      .eq("archived", false)
      .order("name"),
    sb.from("exercise_favorites").select("exercise_id").eq("user_id", user.id),
  ]);
  return (
    <>
      <PageHeader title="Biblioteca de ejercicios" desc="Busca, filtra y marca favoritos. Puedes añadir cualquier ejercicio que quieras." />
      {error ? (
        <p className="card p-6 text-sm text-bad">No se pudo cargar la biblioteca: {error.message}</p>
      ) : (
        <ExerciseLibrary exercises={(exercises ?? []) as ExerciseItem[]} favoriteIds={(favs ?? []).map((f) => f.exercise_id as string)} />
      )}
    </>
  );
}
