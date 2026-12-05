import type { Env } from "../_lib/env";
import { jsonResponse } from "../_lib/json";
import { readConfig } from "../_lib/config";
import { fetchAllLeadRows, parseLeadRow } from "../_lib/leads";

const CACHE_KEY = "cache:public-stats";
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

// Public, unauthenticated — but reads only the Configuration sheet and
// already-public-facing aggregate totals, never visitor-level records or
// anything from Website Events. Independent of whether analytics
// collection itself is running: this never reads Website Events at all.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const cached = await env.APP_KV.get(CACHE_KEY);
  if (cached) return jsonResponse(JSON.parse(cached));

  const config = await readConfig(env);
  if (!config.publicStatsEnabled) {
    const body: DisabledResponse = { enabled: false };
    await env.APP_KV.put(CACHE_KEY, JSON.stringify(body), { expirationTtl: 600 });
    return jsonResponse(body);
  }

  const leads = (await fetchAllLeadRows(env)).map(parseLeadRow);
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
    const body: DisabledResponse = { enabled: false };
    await env.APP_KV.put(CACHE_KEY, JSON.stringify(body), { expirationTtl: 600 });
    return jsonResponse(body);
  }

  const body: EnabledResponse = {
    enabled: true,
    title: config.publicStatsTitle,
    description: config.publicStatsDescription,
    stats,
  };

  await env.APP_KV.put(CACHE_KEY, JSON.stringify(body), { expirationTtl: 600 });
  return jsonResponse(body);
};
