// Central place for configuration read from environment variables.
export const env = {
  appPassword: process.env.APP_PASSWORD || "",
  sessionSecret: process.env.SESSION_SECRET || "",
  encryptionKey: process.env.ENCRYPTION_KEY || "",
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  metaAppId: process.env.META_APP_ID || "",
  metaAppSecret: process.env.META_APP_SECRET || "",
  // Facebook Login for Business: the Configuration ID (Facebook Login for Business → Configurations).
  metaLoginConfigId: process.env.META_LOGIN_CONFIG_ID || "",
  metaApiVersion: process.env.META_API_VERSION || "v24.0",
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  // APP_URL wins; on Vercel we fall back to the production domain Vercel sets automatically.
  appUrl: (
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000"
  ).trim().replace(/\/$/, ""),
  cronSecret: process.env.CRON_SECRET || "",
  // DEMO mode: no Supabase / Meta / Google needed. Data is kept in a local file and
  // Meta + Drive calls are simulated. Used for local testing only.
  demo: process.env.DEMO_MODE === "1",
};

export function requireEnv(name: keyof typeof env) {
  const v = env[name];
  if (!v) throw new Error(`Missing environment variable for ${name}. See SETUP.md.`);
  return v as string;
}
