/**
 * Inicializa la base de datos tras aplicar las migraciones:
 *  - Comprueba que existe el usuario propietario (OWNER_EMAIL), creado desde Supabase → Authentication → Add user.
 *  - Lo añade a allowed_users, guarda preferencias por defecto y siembra perfil/competencias.
 * Uso: npx tsx --env-file=.env.local scripts/bootstrap.mts
 */
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_PREFERENCES, SKILLS } from "../src/lib/profile";
import { PROFILE_ANALYSIS } from "../src/lib/profile-analysis";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const email = process.env.OWNER_EMAIL!.toLowerCase();
const sb = createClient(url, key, { auth: { persistSession: false } });

const { data: users, error } = await sb.auth.admin.listUsers({ page: 1, perPage: 50 });
if (error) throw error;
const owner = users.users.find((u) => u.email?.toLowerCase() === email);
if (!owner) {
  console.error(`No existe el usuario ${email}. Créalo en Supabase → Authentication → Users → Add user (con contraseña) y vuelve a ejecutar.`);
  process.exit(1);
}
const must = <T,>(r: { error: unknown; data?: T }) => {
  if (r.error) throw r.error;
  return r.data;
};
must(await sb.from("allowed_users").upsert({ email }));
must(await sb.from("profiles").upsert({ user_id: owner.id, display_name: email.split("@")[0], headline: PROFILE_ANALYSIS.headline, analysis: PROFILE_ANALYSIS }));
const { data: prefs } = await sb.from("preferences").select("user_id").eq("user_id", owner.id).maybeSingle();
if (!prefs) must(await sb.from("preferences").insert({ user_id: owner.id, data: DEFAULT_PREFERENCES }));
must(await sb.from("profile_skills").upsert(Object.entries(SKILLS).map(([skill, level]) => ({ user_id: owner.id, skill, level }))));
must(await sb.from("profile_experience").delete().eq("user_id", owner.id));
must(
  await sb.from("profile_experience").insert([
    { user_id: owner.id, company: "Metálicas Julio García, S.L.", role: "Desarrollador web", start_date: "2025-07-01", end_date: null, is_tech: true, highlights: PROFILE_ANALYSIS.experience[0].points },
    { user_id: owner.id, company: "Cartonajes Bernabeu", role: "Operario de litografía", start_date: "2025-05-01", end_date: "2025-06-30", is_tech: false, highlights: [] as string[] },
    { user_id: owner.id, company: "Sanganxa – La Caja de Pensar", role: "Desarrollador web", start_date: "2024-04-01", end_date: "2025-02-28", is_tech: true, highlights: PROFILE_ANALYSIS.experience[2].points },
  ]),
);
console.log(`OK: propietario ${email} (${owner.id}) inicializado.`);
