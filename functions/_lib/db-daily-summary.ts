import type { Env } from "./env";
import { getDb, nowMs } from "./db";

export interface DailySummaryMetrics {
  totalVisitors: number;
  uniqueVisitors: number;
  totalSessions: number;
  pageViews: number;
  ctaClicks: number;
  productDemoClicks: number;
  formStarts: number;
  successfulFormSubmissions: number;
  formErrors: number;
  conversionRate: number;
  organicTraffic: number;
  directTraffic: number;
  referralTraffic: number;
  paidTraffic: number;
  otherTraffic: number;
}

/**
 * Idempotently recomputes and overwrites (never increments) a single
 * date's Daily Summary row — one atomic UPSERT, replacing the previous
 * find-row-then-update-or-append Sheets logic. Safe to call repeatedly
 * or concurrently: each call fully replaces the row rather than adding
 * to it, so "avoid double counting" holds regardless of call order.
 */
export async function upsertDailySummaryRow(
  env: Env,
  dateKey: string,
  metrics: DailySummaryMetrics
): Promise<void> {
  await getDb(env)
    .prepare(
      `INSERT INTO daily_summary (
         date_key, total_visitors, unique_visitors, total_sessions, page_views,
         cta_clicks, product_demo_clicks, form_starts, successful_form_submissions,
         form_errors, conversion_rate, organic_traffic, direct_traffic,
         referral_traffic, paid_traffic, other_traffic, updated_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
       ON CONFLICT (date_key) DO UPDATE SET
         total_visitors = ?2, unique_visitors = ?3, total_sessions = ?4, page_views = ?5,
         cta_clicks = ?6, product_demo_clicks = ?7, form_starts = ?8,
         successful_form_submissions = ?9, form_errors = ?10, conversion_rate = ?11,
         organic_traffic = ?12, direct_traffic = ?13, referral_traffic = ?14,
         paid_traffic = ?15, other_traffic = ?16, updated_at = ?17`
    )
    .bind(
      dateKey,
      metrics.totalVisitors,
      metrics.uniqueVisitors,
      metrics.totalSessions,
      metrics.pageViews,
      metrics.ctaClicks,
      metrics.productDemoClicks,
      metrics.formStarts,
      metrics.successfulFormSubmissions,
      metrics.formErrors,
      metrics.conversionRate,
      metrics.organicTraffic,
      metrics.directTraffic,
      metrics.referralTraffic,
      metrics.paidTraffic,
      metrics.otherTraffic,
      nowMs()
    )
    .run();
}
