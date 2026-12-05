import type { LoginInput } from "@/validations/auth";
import type { AdminConfigInput } from "@/validations/admin-config";

export class AdminApiError extends Error {}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  if (!response.ok) {
    const message = await response
      .json()
      .then((data: { error?: string }) => data.error)
      .catch(() => undefined);
    throw new AdminApiError(message ?? "Request failed.");
  }

  return response.json() as Promise<T>;
}

export function login(input: LoginInput): Promise<{ ok: true }> {
  return adminFetch("/api/admin/login", { method: "POST", body: JSON.stringify(input) });
}

export function logout(): Promise<{ ok: true }> {
  return adminFetch("/api/admin/logout", { method: "POST" });
}

export function getSession(): Promise<{ authenticated: boolean; username?: string }> {
  return adminFetch("/api/admin/session");
}

export type DashboardRange = "today" | "7d" | "30d" | "90d" | "custom";

export interface DashboardRangeQuery {
  range: DashboardRange;
  from?: string;
  to?: string;
}

function toQueryString(query: DashboardRangeQuery, extra?: Record<string, string>): string {
  const params = new URLSearchParams({ range: query.range });
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (extra) for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  return `?${params.toString()}`;
}

export interface OverviewData {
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

export function getOverview(query: DashboardRangeQuery): Promise<OverviewData> {
  return adminFetch(`/api/admin/dashboard/overview${toQueryString(query)}`);
}

export interface TrafficData {
  bySource: Record<string, number>;
  byMedium: Record<string, number>;
  byCampaign: Record<string, number>;
  byBucket: Record<"organic" | "direct" | "referral" | "paid" | "other", number>;
  dailyTrend: { date: string; visitors: number }[];
}

export function getTraffic(query: DashboardRangeQuery): Promise<TrafficData> {
  return adminFetch(`/api/admin/dashboard/traffic${toQueryString(query)}`);
}

export interface BehaviourData {
  topPages: { url: string; views: number }[];
  ctaPerformance: Record<string, number>;
  productDemoClicks: number;
  scrollDepthDistribution: Record<"25" | "50" | "75" | "100", number>;
  deviceDistribution: Record<string, number>;
  browserDistribution: Record<string, number>;
}

export function getBehaviour(query: DashboardRangeQuery): Promise<BehaviourData> {
  return adminFetch(`/api/admin/dashboard/behaviour${toQueryString(query)}`);
}

export interface FunnelData {
  stages: { label: string; count: number }[];
  stageConversionRates: number[];
  overallConversionRate: number;
  dailyTrend: { date: string; submissions: number }[];
}

export function getFunnel(query: DashboardRangeQuery): Promise<FunnelData> {
  return adminFetch(`/api/admin/dashboard/funnel${toQueryString(query)}`);
}

export function refreshDashboard(
  query: DashboardRangeQuery
): Promise<OverviewData & { lastRefreshedAt: string }> {
  return adminFetch(`/api/admin/dashboard/refresh${toQueryString(query)}`, { method: "POST" });
}

export interface LeadRecord {
  leadId: string;
  submittedAt: string;
  name: string;
  email: string;
  role: string;
  company: string;
  numberOfEmployees: string;
  currentMethod: string;
  biggestChallenge: string;
  landingPage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  status: string;
}

export function getLeads(
  query: DashboardRangeQuery,
  search?: string
): Promise<{ leads: LeadRecord[]; total: number }> {
  return adminFetch(`/api/admin/leads${toQueryString(query, { search: search ?? "" })}`);
}

export function getLeadsExportUrl(query: DashboardRangeQuery, search?: string): string {
  return `/api/admin/leads/export${toQueryString(query, { search: search ?? "" })}`;
}

export interface AdminConfig {
  analyticsDashboardEnabled: boolean;
  publicStatsEnabled: boolean;
  publicStatsTitle: string;
  publicStatsDescription: string;
}

export function getConfig(): Promise<AdminConfig> {
  return adminFetch("/api/admin/config");
}

export function updateConfig(input: AdminConfigInput): Promise<AdminConfig> {
  return adminFetch("/api/admin/config", { method: "PATCH", body: JSON.stringify(input) });
}
