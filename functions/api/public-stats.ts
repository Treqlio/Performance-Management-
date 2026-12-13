import type { Env } from "../_lib/env";
import { jsonResponse } from "../_lib/json";
import { readConfig } from "../_lib/db-config";
import { fetchAllLeads } from "../_lib/db-leads";

const MIN_SAMPLE_SIZE = 5;

interface DisabledResponse {
  enabled: false;
}

interface EnabledResponse {
  enabled: true;
  title: string;
  description: string;
  stats: { label: string; value: number }[];
}

// Public, unauthenticated — but reads only admin_config and already-
// public-facing aggregate totals from leads, never visitor-level event
// records. Reads D1 directly on every request, no caching layer, per
// the explicit requirement to avoid introducing another mandatory
// external cache.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const config = await readConfig(env);
  if (!config.publicStatsEnabled) {
    return jsonResponse({ enabled: false } satisfies DisabledResponse);
  }

  const leads = await fetchAllLeads(env);
  const companyCount = new Set(leads.map((lead) => lead.company).filter(Boolean)).size;

  const stats: { label: string; value: number }[] = [];
  if (leads.length >= MIN_SAMPLE_SIZE) {
    stats.push({ label: "Early-access registrations", value: leads.length });
  }
  if (companyCount >= MIN_SAMPLE_SIZE) {
    stats.push({ label: "Companies represented", value: companyCount });
  }

  // No stat has enough data yet — hide the whole section rather than show
  // an empty card with just a title.
  if (stats.length === 0) {
    return jsonResponse({ enabled: false } satisfies DisabledResponse);
  }

  return jsonResponse({
    enabled: true,
    title: config.publicStatsTitle,
    description: config.publicStatsDescription,
    stats,
  } satisfies EnabledResponse);
};
