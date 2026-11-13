import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env";

/** Cliente service_role: SOLO en servidor (cron, altas manuales validadas). Nunca se importa desde el cliente. */
export function supabaseAdmin() {
  return createClient(env.supabaseUrl(), env.serviceRoleKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}
