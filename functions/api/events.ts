import type { Env } from "../_lib/env";
import { errorResponse, jsonResponse } from "../_lib/json";
import { eventsPayloadSchema, type EventPayload } from "../_lib/validation";
import { checkRateLimit } from "../_lib/rate-limit";
import { formatIst, getGeoInfo, getRequestIp, parseUserAgent } from "../_lib/identity";
import { appendRows } from "../_lib/sheets";
import { EVENTS_COLUMNS, SHEET_NAMES, rowFromColumns } from "../_lib/sheets-schema";

function buildRow(event: EventPayload, request: Request): (string | number)[] {
  const { deviceCategory, browser, os } = parseUserAgent(request.headers.get("User-Agent"));
  const { country, city } = getGeoInfo(request);
  const properties = event.properties ?? {};

  return rowFromColumns(EVENTS_COLUMNS, {
    "Event ID": event.eventId,
    "Event Name": event.event,
    "Event Timestamp (IST)": formatIst(new Date()),
    "Anonymous Visitor ID": event.visitorId,
    "Session ID": event.sessionId,
    "Page URL": event.page.url,
    "Page Title": event.page.title,
    "Referrer URL": event.page.referrer,
    "Device Category": deviceCategory,
    Browser: browser,
    "Operating System": os,
    Country: country,
    City: city,
    "UTM Source": event.utm?.source ?? "",
    "UTM Medium": event.utm?.medium ?? "",
    "UTM Campaign": event.utm?.campaign ?? "",
    "UTM Term": event.utm?.term ?? "",
    "UTM Content": event.utm?.content ?? "",
    "Click Text": typeof properties.label === "string" ? properties.label : "",
    "Click ID": typeof properties.id === "string" ? properties.id : "",
    "Click Classes": typeof properties.classes === "string" ? properties.classes : "",
    "Scroll Percentage": typeof properties.depth === "number" ? properties.depth : "",
    "Additional Event Properties": Object.keys(properties).length
      ? JSON.stringify(properties)
      : "",
    "Is Synthetic": event.isSynthetic === true,
  });
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = getRequestIp(request);

  // Fail OPEN: analytics must never crash or block on a KV problem —
  // "limited" still blocks (it's a genuine rate-limit hit), but
  // "unavailable" (the KV store itself failed, e.g. daily write-quota
  // exhaustion) just proceeds, since tracking is non-critical.
  const rateLimitResult = await checkRateLimit(env, `ratelimit:events:${ip}`, {
    limit: 120,
    windowSeconds: 60,
  });
  if (rateLimitResult.status === "limited") return errorResponse("Rate limit exceeded", 429);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const parsed = eventsPayloadSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Invalid event payload", 400);

  // Event-ID deduplication now happens at reporting time (see
  // _lib/aggregate.ts's fetchEventsInRange), not here — every validated
  // event in the batch is appended unconditionally. A genuinely retried
  // batch can produce duplicate rows in the raw sheet; every dashboard
  // aggregation collapses them by Event ID before computing any metric.
  const rows = parsed.data.events.map((event) => buildRow(event, request));

  if (rows.length > 0) {
    await appendRows(env, SHEET_NAMES.events, rows);
  }

  return jsonResponse({ accepted: rows.length });
};
