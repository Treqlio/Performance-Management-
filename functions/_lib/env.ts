// Typed bindings/secrets for every Pages Function. `wrangler types` can
// regenerate a fuller version of this from wrangler.jsonc, but ADMIN_*/
// SESSION_SECRET below are hand-maintained since they come from
// `wrangler secret put` / `.dev.vars`, not the config file.
//
// D1 (DB) is the only persistent store the Pages Functions app depends
// on — there is no KV binding and no Google Sheets/OAuth access here.
// Leads are synced to Google Sheets (via the existing Apps Script Web
// App) by a separate companion Worker — see workers/sync-worker/ — which
// consumes LEAD_SYNC_QUEUE and has its own, separate Env/secrets.
export interface Env {
  DB: D1Database;
  LEAD_SYNC_QUEUE: Queue;
  ADMIN_USERNAME: string;
  ADMIN_PASSWORD_HASH: string;
  SESSION_SECRET: string;
}
