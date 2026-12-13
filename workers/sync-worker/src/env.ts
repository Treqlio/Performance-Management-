export interface Env {
  DB: D1Database;
  APPS_SCRIPT_URL: string;
  APPS_SCRIPT_SHARED_SECRET: string;
}

export interface LeadSyncMessage {
  leadId: string;
}
