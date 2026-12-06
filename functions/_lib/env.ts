// Typed bindings/secrets for every Pages Function. `wrangler types` can
// regenerate a fuller version of this from wrangler.jsonc, but the fields
// below (KV binding + Google/admin secrets) are hand-maintained since they
// come from `wrangler secret put` / `.dev.vars`, not the config file.
export interface Env {
  APP_KV: KVNamespace;
  GOOGLE_CLIENT_EMAIL: string;
  GOOGLE_PRIVATE_KEY: string;
  GOOGLE_SHEET_ID: string;
  ADMIN_USERNAME: string;
  ADMIN_PASSWORD_HASH: string;
  SESSION_SECRET: string;
  // Registration storage/email now goes through a Google Apps Script Web
  // App instead of a direct Sheets write (see functions/_lib/apps-script-client.ts
  // and apps-script/Code.gs) — GOOGLE_PRIVATE_KEY etc. above are unrelated
  // to this and stay in use by events/public-stats/admin.
  APPS_SCRIPT_URL: string;
  APPS_SCRIPT_SHARED_SECRET: string;
}
