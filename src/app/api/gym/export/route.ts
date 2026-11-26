import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/supabase/server";

export const maxDuration = 60;

/** Exporta todos tus datos de Gimnasio en JSON. Solo el propietario; las fotos no se incluyen (son archivos privados aparte). */
export async function GET() {
  const { sb, user } = await requireUser();
  if (user.email?.toLowerCase() !== env.ownerEmail().toLowerCase()) return NextResponse.json({ error: "Sin permiso" }, { status: 403 });

  const [exercises, favorites, routines, sessions, records, measurements, planned, photos] = await Promise.all([
    sb.from("exercises").select("*").eq("user_id", user.id),
    sb.from("exercise_favorites").select("exercise_id").eq("user_id", user.id),
    sb.from("routines").select("*, routine_days(*, routine_exercises(*))").eq("user_id", user.id),
    sb.from("workout_sessions").select("*, workout_exercises(*, workout_sets(*))").eq("user_id", user.id).order("started_at"),
    sb.from("personal_records").select("*").eq("user_id", user.id).order("achieved_on"),
    sb.from("body_measurements").select("*").eq("user_id", user.id).order("measured_on"),
    sb.from("planned_sessions").select("*").eq("user_id", user.id).order("planned_on"),
    sb.from("progress_photos").select("id, taken_on, measurement_id, created_at").eq("user_id", user.id).order("taken_on"),
  ]);
  const failed = [exercises, favorites, routines, sessions, records, measurements, planned, photos].find((r) => r.error);
  if (failed?.error) return NextResponse.json({ error: failed.error.message }, { status: 500 });

  const body = {
    app: "job-radar-360/gym",
    exportedAt: new Date().toISOString(),
    exercises: exercises.data,
    favorites: favorites.data,
    routines: routines.data,
    sessions: sessions.data,
    personalRecords: records.data,
    bodyMeasurements: measurements.data,
    plannedSessions: planned.data,
    progressPhotos: photos.data,
  };
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="gym-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
