const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Falta la variable de entorno ${k}`);
  return v;
};

export const env = {
  supabaseUrl: () => need("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => need("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  serviceRoleKey: () => need("SUPABASE_SERVICE_ROLE_KEY"),
  cronSecret: () => need("CRON_SECRET"),
  ownerEmail: () => need("OWNER_EMAIL"),
  appUrl: () => process.env.APP_URL ?? "http://localhost:3000",
  resendKey: () => process.env.RESEND_API_KEY ?? null,
  mailFrom: () => process.env.MAIL_FROM ?? "Job Radar 360 <onboarding@resend.dev>",
  vapidPublic: () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
  vapidPrivate: () => process.env.VAPID_PRIVATE_KEY ?? null,
};
