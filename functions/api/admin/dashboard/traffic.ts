import type { Env } from "../../../_lib/env";
import { jsonResponse, errorResponse } from "../../../_lib/json";
import {
  computeTraffic,
  fetchEventsInRange,
  getCachedOrCompute,
  parseRangeFromUrl,
} from "../../../_lib/aggregate";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const resolved = parseRangeFromUrl(new URL(request.url));
  const cacheKey = `cache:dashboard:traffic:${resolved.startDate}:${resolved.endDate}`;

  try {
    const data = await getCachedOrCompute(env, cacheKey, async () => {
      const events = await fetchEventsInRange(env, resolved);
      return computeTraffic(events, resolved);
    });
    return jsonResponse(data);
  } catch (error) {
    console.error("traffic aggregate failed", error);
    return errorResponse("Unable to reach Google Sheets. Try again or check Configuration.", 502);
  }
};
