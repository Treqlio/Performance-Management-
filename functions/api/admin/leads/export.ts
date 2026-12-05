import type { Env } from "../../../_lib/env";
import { errorResponse } from "../../../_lib/json";
import { fetchLeadsInRange, parseRangeFromUrl } from "../../../_lib/aggregate";
import { filterLeadsBySearch, leadsToCsv, parseLeadRow } from "../../../_lib/leads";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const resolved = parseRangeFromUrl(url);
  const search = url.searchParams.get("search") ?? "";

  try {
    const rawRows = await fetchLeadsInRange(env, resolved);
    const leads = filterLeadsBySearch(rawRows.map(parseLeadRow), search);
    const csv = leadsToCsv(leads);

    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="treqlio-leads-${resolved.startDate}-to-${resolved.endDate}.csv"`,
      },
    });
  } catch (error) {
    console.error("leads export failed", error);
    return errorResponse("Unable to reach Google Sheets. Try again or check Configuration.", 502);
  }
};
