// ─── Domain Types ───────────────────────────────────────────────────────────

export type KPIStatus = "on_track" | "at_risk" | "off_track" | "not_started";
export type KPIPeriod = "daily" | "weekly" | "monthly" | "quarterly" | "annual";
export type KPIUnit = "number" | "percentage" | "currency" | "ratio";

export interface KPI {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  unit: KPIUnit;
  period: KPIPeriod;
  target: number;
  current: number;
  baseline: number | null;
  status: KPIStatus;
  ownerId: string;
  teamId: string | null;
  parentKpiId: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type GoalStatus = "draft" | "active" | "completed" | "cancelled";
export type GoalPriority = "low" | "medium" | "high" | "critical";

export interface Goal {
  id: string;
  organizationId: string;
  title: string;
  description: string | null;
  status: GoalStatus;
  priority: GoalPriority;
  ownerId: string;
  teamId: string | null;
  parentGoalId: string | null;
  startDate: string;
  dueDate: string;
  completedAt: string | null;
  kpiIds: string[];
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  plan: "free" | "starter" | "growth" | "enterprise";
  createdAt: string;
}

export interface User {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: "owner" | "admin" | "member" | "viewer";
  createdAt: string;
}

export interface Team {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  leadId: string | null;
  memberIds: string[];
  createdAt: string;
}

// ─── API / Utility Types ─────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface ApiError {
  message: string;
  code?: string;
  details?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

// ─── UI Types ─────────────────────────────────────────────────────────────────

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  badge?: string;
  disabled?: boolean;
}
