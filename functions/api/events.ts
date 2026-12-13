import type { Env } from "../_lib/env";
import { errorResponse, jsonResponse } from "../_lib/json";
import { eventsPayloadSchema, type EventPayload } from "../_lib/validation";
import { checkRateLimit } from "../_lib/db-rate-limit";
import { insertEvents, type NewEvent } from "../_lib/db-events";
import { formatIst, getGeoInfo, getRequestIp, parseUserAgent } from "../_lib/identity";

function buildEvent(event: EventPayload, request: Request): NewEvent {
  const { deviceCategory, browser, os } = parseUserAgent(request.headers.get("User-Agent"));
  const { country, city } = getGeoInfo(request);
  const properties = event.properties ?? {};

  return {
    eventId: event.eventId,
    eventName: event.event,
    eventTimestampIst: formatIst(new Date()),
    visitorId: event.visitorId,
    sessionId: event.sessionId,
    pageUrl: event.page.url,
    pageTitle: event.page.title,
    referrerUrl: event.page.referrer,
    deviceCategory,
    browser,
    operatingSystem: os,
    country,
    city,
    utmSource: event.utm?.source ?? "",
    utmMedium: event.utm?.medium ?? "",
    utmCampaign: event.utm?.campaign ?? "",
    utmTerm: event.utm?.term ?? "",
    utmContent: event.utm?.content ?? "",
    clickText: typeof properties.label === "string" ? properties.label : "",
    clickId: typeof properties.id === "string" ? properties.id : "",
    clickClasses: typeof properties.classes === "string" ? properties.classes : "",
    scrollPercentage: typeof properties.depth === "number" ? String(properties.depth) : "",
    additionalProperties: Object.keys(properties).length ? JSON.stringify(properties) : "",
    isSynthetic: event.isSynthetic === true,
  };
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = getRequestIp(request);

  // Fail OPEN: analytics must never crash or block on a D1 problem —
  // "limited" still blocks (it's a genuine rate-limit hit), but
  // "unavailable" (D1 itself failed) just proceeds, since tracking is
  // non-critical.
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

  // Event-ID deduplication now happens at write time via the
  // events.event_id UNIQUE constraint (see _lib/db-events.ts) — every
  // validated event in the batch is passed through unconditionally; a
  // genuinely retried batch is silently and atomically deduped.
  const events = parsed.data.events.map((event) => buildEvent(event, request));

  await insertEvents(env, events);

  return jsonResponse({ accepted: events.length });
};
