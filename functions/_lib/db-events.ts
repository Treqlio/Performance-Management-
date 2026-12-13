import type { Env } from "./env";
import { getDb } from "./db";
import type { EventRow, ResolvedRange } from "./aggregate";

export interface NewEvent {
  eventId: string;
  eventName: string;
  eventTimestampIst: string;
  visitorId: string;
  sessionId: string;
  pageUrl: string;
  pageTitle: string;
  referrerUrl: string;
  deviceCategory: string;
  browser: string;
  operatingSystem: string;
  country: string;
  city: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmContent: string;
  clickText: string;
  clickId: string;
  clickClasses: string;
  scrollPercentage: string;
  additionalProperties: string;
  isSynthetic: boolean;
}

const INSERT_EVENT_SQL = `
  INSERT OR IGNORE INTO events (
    event_id, event_name, event_timestamp_ist, date_key, visitor_id, session_id,
    page_url, page_title, referrer_url, device_category, browser, operating_system,
    country, city, utm_source, utm_medium, utm_campaign, utm_term, utm_content,
    click_text, click_id, click_classes, scroll_percentage, additional_properties, is_synthetic
  ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25)
`;

/**
 * Batched write-time dedup: a genuinely retried batch produces the same
 * event_id twice, and `INSERT OR IGNORE` against the `event_id` UNIQUE
 * constraint (migrations/0005_events.sql) silently drops the repeat —
 * replacing the previous read-time JS dedup in _lib/aggregate.ts.
 * `db.batch()` runs as a single atomic round trip.
 */
export async function insertEvents(env: Env, events: NewEvent[]): Promise<void> {
  if (events.length === 0) return;

  const db = getDb(env);
  const statements = events.map((event) =>
    db
      .prepare(INSERT_EVENT_SQL)
      .bind(
        event.eventId,
        event.eventName,
        event.eventTimestampIst,
        event.eventTimestampIst.slice(0, 10),
        event.visitorId,
        event.sessionId,
        event.pageUrl,
        event.pageTitle,
        event.referrerUrl,
        event.deviceCategory,
        event.browser,
        event.operatingSystem,
        event.country,
        event.city,
        event.utmSource,
        event.utmMedium,
        event.utmCampaign,
        event.utmTerm,
        event.utmContent,
        event.clickText,
        event.clickId,
        event.clickClasses,
        event.scrollPercentage,
        event.additionalProperties,
        event.isSynthetic ? 1 : 0
      )
  );
  await db.batch(statements);
}

interface EventSelectRow {
  event_id: string;
  event_name: string;
  date_key: string;
  visitor_id: string;
  session_id: string;
  page_url: string;
  referrer_url: string;
  device_category: string;
  browser: string;
  utm_source: string;
  utm_medium: string;
  scroll_percentage: string;
  is_synthetic: number;
}

/**
 * Indexed `WHERE date_key BETWEEN ? AND ?` query (idx_events_date_key) —
 * this is where "efficient SQL" actually pays off versus the previous
 * Sheets implementation, which unconditionally fetched the entire tab
 * and filtered in JS. Every pure compute function in _lib/aggregate.ts
 * that consumes the result is unchanged.
 */
export async function fetchEventsInRange(
  env: Env,
  { startDate, endDate }: ResolvedRange,
  { includeSynthetic = false }: { includeSynthetic?: boolean } = {}
): Promise<EventRow[]> {
  const result = await getDb(env)
    .prepare(
      `SELECT event_id, event_name, date_key, visitor_id, session_id, page_url,
              referrer_url, device_category, browser, utm_source, utm_medium,
              scroll_percentage, is_synthetic
       FROM events
       WHERE date_key BETWEEN ?1 AND ?2 ${includeSynthetic ? "" : "AND is_synthetic = 0"}`
    )
    .bind(startDate, endDate)
    .all<EventSelectRow>();

  return result.results.map((row) => ({
    eventId: row.event_id,
    name: row.event_name,
    dateKey: row.date_key,
    visitorId: row.visitor_id,
    sessionId: row.session_id,
    pageUrl: row.page_url,
    referrer: row.referrer_url,
    device: row.device_category,
    browser: row.browser,
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    scrollPercentage: row.scroll_percentage,
    isSynthetic: row.is_synthetic === 1,
  }));
}
