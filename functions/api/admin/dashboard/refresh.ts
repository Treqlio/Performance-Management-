import type { Env } from "../../../_lib/env";
import { jsonResponse, errorResponse } from "../../../_lib/json";
import {
  computeOverview,
  fetchEventsInRange,
  parseRangeFromUrl,
  upsertDailySummaryForDate,
} from "../../../_lib/aggregate";
import { istDateKey } from "../../../_lib/identity";

const SECTIONS = ["overview", "traffic", "behaviour", "funnel"];

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const resolved = parseRangeFromUrl(new URL(request.url));

  for (const section of SECTIONS) {
    await env.APP_KV.delete(`cache:dashboard:${section}:${resolved.startDate}:${resolved.endDate}`);
  }

  try {
    const events = await fetchEventsInRange(env, resolved);
    const overview = computeOverview(events);

    // Best-effort, non-blocking: keep today's Daily Summary row fresh
    // without making the refresh button wait on an extra Sheets write.
    waitUntil(upsertDailySummaryForDate(env, istDateKey()).catch((error) => {
      console.error("Daily Summary upsert failed during refresh", error);
    }));

    return jsonResponse({ ...overview, range: resolved, lastRefreshedAt: new Date().toISOString() });
  } catch (error) {
    console.error("refresh failed", error);
    return errorResponse("Unable to reach Google Sheets. Try again or check Configuration.", 502);
  }
};
