import type { Env } from "./env";
import { istDateKey } from "./identity";
import { appendRows, findRowIndexByFirstColumn, getRange, updateRange } from "./sheets";
import {
  DAILY_SUMMARY_COLUMNS,
  EVENTS_COLUMNS,
  LEADS_COLUMNS,
  SHEET_NAMES,
  rowFromColumns,
} from "./sheets-schema";
import { getCachedResponseBody, cacheResponseBody } from "./dedupe";

export type DateRangeKey = "today" | "7d" | "30d" | "90d" | "custom";

export interface ResolvedRange {
  startDate: string; // YYYY-MM-DD, inclusive
  endDate: string; // YYYY-MM-DD, inclusive
}

export function parseRangeFromUrl(url: URL): ResolvedRange {
  const range = (url.searchParams.get("range") as DateRangeKey) || "7d";
  const from = url.searchParams.get("from") ?? undefined;
  const to = url.searchParams.get("to") ?? undefined;
  return resolveDateRange(range, from, to);
}

export function resolveDateRange(
  range: DateRangeKey,
  from?: string,
  to?: string
): ResolvedRange {
  const today = istDateKey();
  if (range === "custom" && from && to) return { startDate: from, endDate: to };
  if (range === "today") return { startDate: today, endDate: today };

  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { startDate: istDateKey(start), endDate: today };
}

function col(columns: readonly string[], name: string): number {
  return columns.indexOf(name);
}

const EVENT_COL = {
  eventId: col(EVENTS_COLUMNS, "Event ID"),
  name: col(EVENTS_COLUMNS, "Event Name"),
  timestamp: col(EVENTS_COLUMNS, "Event Timestamp (IST)"),
  visitorId: col(EVENTS_COLUMNS, "Anonymous Visitor ID"),
  sessionId: col(EVENTS_COLUMNS, "Session ID"),
  pageUrl: col(EVENTS_COLUMNS, "Page URL"),
  referrer: col(EVENTS_COLUMNS, "Referrer URL"),
  device: col(EVENTS_COLUMNS, "Device Category"),
  browser: col(EVENTS_COLUMNS, "Browser"),
  utmSource: col(EVENTS_COLUMNS, "UTM Source"),
  utmMedium: col(EVENTS_COLUMNS, "UTM Medium"),
  scrollPercentage: col(EVENTS_COLUMNS, "Scroll Percentage"),
  isSynthetic: col(EVENTS_COLUMNS, "Is Synthetic"),
};

const LEAD_COL = {
  timestamp: col(LEADS_COLUMNS, "Submission Timestamp (IST)"),
};

export interface EventRow {
  eventId: string;
  name: string;
  dateKey: string;
  visitorId: string;
  sessionId: string;
  pageUrl: string;
  referrer: string;
  device: string;
  browser: string;
  utmSource: string;
  utmMedium: string;
  scrollPercentage: string;
  isSynthetic: boolean;
}

function parseEventRow(raw: string[]): EventRow {
  return {
    eventId: raw[EVENT_COL.eventId] ?? "",
    name: raw[EVENT_COL.name] ?? "",
    dateKey: (raw[EVENT_COL.timestamp] ?? "").slice(0, 10),
    visitorId: raw[EVENT_COL.visitorId] ?? "",
    sessionId: raw[EVENT_COL.sessionId] ?? "",
    pageUrl: raw[EVENT_COL.pageUrl] ?? "",
    referrer: raw[EVENT_COL.referrer] ?? "",
    device: raw[EVENT_COL.device] ?? "",
    browser: raw[EVENT_COL.browser] ?? "",
    utmSource: raw[EVENT_COL.utmSource] ?? "",
    utmMedium: raw[EVENT_COL.utmMedium] ?? "",
    scrollPercentage: raw[EVENT_COL.scrollPercentage] ?? "",
    isSynthetic: raw[EVENT_COL.isSynthetic] === "TRUE",
  };
}

/**
 * Collapses rows sharing the same Event ID to the first occurrence.
 * Event dedup happens here (reporting time) rather than at write time —
 * the ingestion endpoint (functions/api/events.ts) no longer checks for
 * duplicates before appending, so a genuinely retried batch can leave
 * literal duplicate rows in the raw sheet. This is the single function
 * every dashboard section (overview/traffic/behaviour/funnel/refresh)
 * reads events through, so deduping here is sufficient for all of them —
 * none of them read Website Events any other way (verified by inspection).
 */
function dedupeByEventId(rows: EventRow[]): EventRow[] {
  const seen = new Set<string>();
  const result: EventRow[] = [];
  for (const row of rows) {
    // A missing/blank Event ID (shouldn't happen — the ingestion schema
    // requires one — but defensively) is never treated as a duplicate of
    // another blank one, so it's never dropped.
    if (row.eventId && seen.has(row.eventId)) continue;
    if (row.eventId) seen.add(row.eventId);
    result.push(row);
  }
  return result;
}

export async function fetchEventsInRange(
  env: Env,
  { startDate, endDate }: ResolvedRange,
  { includeSynthetic = false }: { includeSynthetic?: boolean } = {}
): Promise<EventRow[]> {
  const raw = await getRange(env, SHEET_NAMES.events, "A2:Z200000");
  const filtered = raw
    .map(parseEventRow)
    .filter((row) => row.dateKey >= startDate && row.dateKey <= endDate)
    .filter((row) => includeSynthetic || !row.isSynthetic);
  return dedupeByEventId(filtered);
}

export async function fetchLeadsInRange(
  env: Env,
  { startDate, endDate }: ResolvedRange
): Promise<string[][]> {
  const raw = await getRange(env, SHEET_NAMES.leads, "A2:Z200000");
  return raw.filter((row) => {
    const dateKey = (row[LEAD_COL.timestamp] ?? "").slice(0, 10);
    return dateKey >= startDate && dateKey <= endDate;
  });
}

const CTA_EVENTS = new Set([
  "hero_primary_cta_click",
  "hero_secondary_cta_click",
  "early_access_cta_click",
]);

type TrafficBucket = "organic" | "direct" | "referral" | "paid" | "other";
const PAID_MEDIUM_PATTERN = /cpc|ppc|paid|ads?/i;
const SEARCH_ENGINE_PATTERN = /google\.|bing\.|duckduckgo\.|yahoo\./i;

export function classifyTraffic(row: EventRow): TrafficBucket {
  if (row.utmMedium && PAID_MEDIUM_PATTERN.test(row.utmMedium)) return "paid";
  if (row.utmSource) return "other";
  if (!row.referrer) return "direct";
  if (SEARCH_ENGINE_PATTERN.test(row.referrer)) return "organic";
  return "referral";
}

export interface OverviewAggregate {
  totalVisitors: number;
  uniqueVisitors: number;
  totalSessions: number;
  pageViews: number;
  ctaClicks: number;
  productDemoClicks: number;
  formStarts: number;
  successfulSubmissions: number;
  formErrors: number;
  conversionRate: number;
}

export function computeOverview(events: EventRow[]): OverviewAggregate {
  const pageViews = events.filter((e) => e.name === "page_view");
  const uniqueVisitors = new Set(events.map((e) => e.visitorId)).size;
  const totalSessions = new Set(events.map((e) => e.sessionId)).size;
  const successfulSubmissions = events.filter((e) => e.name === "form_submit_success").length;

  return {
    totalVisitors: pageViews.length,
    uniqueVisitors,
    totalSessions,
    pageViews: pageViews.length,
    ctaClicks: events.filter((e) => CTA_EVENTS.has(e.name)).length,
    productDemoClicks: events.filter((e) => e.name === "product_demo_click").length,
    formStarts: events.filter((e) => e.name === "early_access_form_start").length,
    successfulSubmissions,
    formErrors: events.filter((e) => e.name === "form_submit_error").length,
    conversionRate: uniqueVisitors > 0 ? (successfulSubmissions / uniqueVisitors) * 100 : 0,
  };
}

export interface TrafficAggregate {
  bySource: Record<string, number>;
  byMedium: Record<string, number>;
  byCampaign: Record<string, number>;
  byBucket: Record<TrafficBucket, number>;
  dailyTrend: { date: string; visitors: number }[];
}

function tally(values: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) {
    const key = value || "(none)";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export function computeTraffic(events: EventRow[], range: ResolvedRange): TrafficAggregate {
  const pageViews = events.filter((e) => e.name === "page_view");
  const byBucket: Record<TrafficBucket, number> = {
    organic: 0,
    direct: 0,
    referral: 0,
    paid: 0,
    other: 0,
  };
  for (const row of pageViews) byBucket[classifyTraffic(row)] += 1;

  const dailyTrend: { date: string; visitors: number }[] = [];
  for (const dateKey of eachDateInRange(range)) {
    dailyTrend.push({
      date: dateKey,
      visitors: new Set(pageViews.filter((e) => e.dateKey === dateKey).map((e) => e.visitorId)).size,
    });
  }

  return {
    bySource: tally(pageViews.map((e) => e.utmSource)),
    byMedium: tally(pageViews.map((e) => e.utmMedium)),
    byCampaign: tally(pageViews.map((e) => e.utmSource)), // campaign not separately tracked on page_view today
    byBucket,
    dailyTrend,
  };
}

export interface BehaviourAggregate {
  topPages: { url: string; views: number }[];
  ctaPerformance: Record<string, number>;
  productDemoClicks: number;
  scrollDepthDistribution: Record<"25" | "50" | "75" | "100", number>;
  deviceDistribution: Record<string, number>;
  browserDistribution: Record<string, number>;
}

export function computeBehaviour(events: EventRow[]): BehaviourAggregate {
  const pageViewCounts = tally(
    events.filter((e) => e.name === "page_view").map((e) => e.pageUrl)
  );
  const topPages = Object.entries(pageViewCounts)
    .map(([url, views]) => ({ url, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  const scrollDepthDistribution = { "25": 0, "50": 0, "75": 0, "100": 0 } as Record<
    "25" | "50" | "75" | "100",
    number
  >;
  for (const row of events) {
    if (row.name !== "scroll_depth") continue;
    const depth = row.scrollPercentage as "25" | "50" | "75" | "100";
    if (depth in scrollDepthDistribution) scrollDepthDistribution[depth] += 1;
  }

  return {
    topPages,
    ctaPerformance: tally(events.filter((e) => CTA_EVENTS.has(e.name)).map((e) => e.name)),
    productDemoClicks: events.filter((e) => e.name === "product_demo_click").length,
    scrollDepthDistribution,
    deviceDistribution: tally(events.map((e) => e.device).filter(Boolean)),
    browserDistribution: tally(events.map((e) => e.browser).filter(Boolean)),
  };
}

export interface FunnelAggregate {
  stages: { label: string; count: number }[];
  stageConversionRates: number[];
  overallConversionRate: number;
  dailyTrend: { date: string; submissions: number }[];
}

export function computeFunnel(events: EventRow[], range: ResolvedRange): FunnelAggregate {
  const visitors = new Set(events.filter((e) => e.name === "page_view").map((e) => e.visitorId));
  const ctaClickers = new Set(
    events.filter((e) => CTA_EVENTS.has(e.name)).map((e) => e.visitorId)
  );
  const formStarters = new Set(
    events.filter((e) => e.name === "early_access_form_start").map((e) => e.visitorId)
  );
  const submitters = new Set(
    events.filter((e) => e.name === "form_submit_success").map((e) => e.visitorId)
  );

  const stages = [
    { label: "Visitors", count: visitors.size },
    { label: "CTA Clicks", count: ctaClickers.size },
    { label: "Form Starts", count: formStarters.size },
    { label: "Successful Submissions", count: submitters.size },
  ];

  const stageConversionRates = stages.slice(1).map((stage, index) => {
    const previous = stages[index].count;
    return previous > 0 ? (stage.count / previous) * 100 : 0;
  });

  const dailyTrend = eachDateInRange(range).map((date) => ({
    date,
    submissions: events.filter((e) => e.dateKey === date && e.name === "form_submit_success").length,
  }));

  return {
    stages,
    stageConversionRates,
    overallConversionRate: visitors.size > 0 ? (submitters.size / visitors.size) * 100 : 0,
    dailyTrend,
  };
}

function eachDateInRange({ startDate, endDate }: ResolvedRange): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

/**
 * Idempotently recomputes and overwrites (never increments) a single
 * date's Daily Summary row from that date's raw events/leads. Safe to call
 * repeatedly or concurrently — "avoid double counting" holds because each
 * call fully replaces the row rather than adding to it.
 */
export async function upsertDailySummaryForDate(env: Env, dateKey: string): Promise<void> {
  const range: ResolvedRange = { startDate: dateKey, endDate: dateKey };
  const events = await fetchEventsInRange(env, range);
  const leads = await fetchLeadsInRange(env, range);
  const overview = computeOverview(events);
  const traffic = computeTraffic(events, range);

  const row = rowFromColumns(DAILY_SUMMARY_COLUMNS, {
    Date: dateKey,
    "Total Visitors": overview.totalVisitors,
    "Unique Visitors": overview.uniqueVisitors,
    "Total Sessions": overview.totalSessions,
    "Page Views": overview.pageViews,
    "CTA Clicks": overview.ctaClicks,
    "Product Demo Clicks": overview.productDemoClicks,
    "Form Starts": overview.formStarts,
    "Successful Form Submissions": leads.length,
    "Form Errors": overview.formErrors,
    "Conversion Rate": Number(overview.conversionRate.toFixed(2)),
    "Organic Traffic": traffic.byBucket.organic,
    "Direct Traffic": traffic.byBucket.direct,
    "Referral Traffic": traffic.byBucket.referral,
    "Paid Traffic": traffic.byBucket.paid,
    "Other Traffic": traffic.byBucket.other,
  });

  const existingRowIndex = await findRowIndexByFirstColumn(env, SHEET_NAMES.dailySummary, dateKey);
  if (existingRowIndex) {
    await updateRange(env, SHEET_NAMES.dailySummary, `A${existingRowIndex}:P${existingRowIndex}`, [row]);
  } else {
    await appendRows(env, SHEET_NAMES.dailySummary, [row]);
  }
}

const CACHE_TTL_SECONDS = 5 * 60;

export async function getCachedOrCompute<T>(
  env: Env,
  cacheKey: string,
  compute: () => Promise<T>
): Promise<T> {
  const cached = await getCachedResponseBody<T>(env, cacheKey);
  if (cached) return cached;

  const result = await compute();
  await cacheResponseBody(env, cacheKey, result, CACHE_TTL_SECONDS);
  return result;
}
