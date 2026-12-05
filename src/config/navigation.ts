import {
  LayoutDashboard,
  TrendingUp,
  Target,
  Users,
  BarChart3,
  Settings,
} from "lucide-react";

export const dashboardNavItems = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    description: "Overview of your organization's performance",
  },
  {
    title: "KPIs",
    href: "/kpis",
    icon: TrendingUp,
    description: "Track and manage key performance indicators",
  },
  {
    title: "Goals",
    href: "/goals",
    icon: Target,
    description: "Set and monitor organizational goals",
  },
  {
    title: "Team",
    href: "/team",
    icon: Users,
    description: "Manage team members and assignments",
  },
  {
    title: "Reports",
    href: "/reports",
    icon: BarChart3,
    description: "Generate and view performance reports",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Configure your workspace",
  },
] as const;
