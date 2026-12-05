import {
  Activity,
  Target,
  Users,
  LineChart,
  ShieldCheck,
  Sparkles,
  Plug,
  Eye,
  Zap,
  FileSpreadsheet,
  MessageCircle,
  RefreshCw,
  UsersRound,
  Repeat,
  UserCheck,
  ClipboardList,
  TrendingUp,
  Workflow,
  UserCog,
  Building2,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CircleDot,
  type LucideIcon,
} from "lucide-react";

import type { IconName } from "@/content/types";

const registry: Record<IconName, LucideIcon> = {
  activity: Activity,
  target: Target,
  users: Users,
  "line-chart": LineChart,
  "shield-check": ShieldCheck,
  sparkles: Sparkles,
  plug: Plug,
  eye: Eye,
  zap: Zap,
  "file-spreadsheet": FileSpreadsheet,
  "message-circle": MessageCircle,
  "refresh-cw": RefreshCw,
  "users-round": UsersRound,
  repeat: Repeat,
  "user-check": UserCheck,
  "clipboard-list": ClipboardList,
  "trending-up": TrendingUp,
  workflow: Workflow,
  "user-cog": UserCog,
  "building-2": Building2,
  "bar-chart-3": BarChart3,
  "check-circle": CheckCircle2,
  "alert-triangle": AlertTriangle,
  clock: Clock,
  "circle-dot": CircleDot,
};

export interface IconProps {
  name: IconName;
  className?: string;
}

/**
 * Resolves a content-file icon name (a plain string, so content stays free
 * of React imports) to its lucide-react component.
 */
export function Icon({ name, className }: IconProps) {
  const Component = registry[name];
  return <Component className={className} aria-hidden="true" />;
}
