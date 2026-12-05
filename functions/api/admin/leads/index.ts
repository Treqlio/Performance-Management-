import type { Env } from "../../../_lib/env";
import { jsonResponse, errorResponse } from "../../../_lib/json";
import { fetchLeadsInRange, parseRangeFromUrl } from "../../../_lib/aggregate";
import { filterLeadsBySearch, parseLeadRow } from "../../../_lib/leads";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const resolved = parseRangeFromUrl(url);
  const search = url.searchParams.get("search") ?? "";

  try {
    const rawRows = await fetchLeadsInRange(env, resolved);
    const leads = filterLeadsBySearch(rawRows.map(parseLeadRow), search);
    return jsonResponse({ leads, total: leads.length });
  } catch (error) {
    console.error("leads list failed", error);
    return errorResponse("Unable to reach Google Sheets. Try again or check Configuration.", 502);
  }
};
