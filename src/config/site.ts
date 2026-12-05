export const siteConfig = {
  name: "Treqlio",
  description:
    "Treqlio is a KPI management system for HR teams and managers. Set, assign, track and review employee and team KPIs in one place instead of spreadsheets and manual follow-ups.",
  url: import.meta.env.VITE_APP_URL ?? "https://treqlio.com",
  ogImage: "/images/og.png",
  creator: "@treqlio",
  keywords: [
    "HR KPI management",
    "employee KPI tracking",
    "team performance management",
    "KPI management system",
    "manager performance tracking",
    "spreadsheet replacement for HR",
  ],
} as const;

export type SiteConfig = typeof siteConfig;
