export const siteConfig = {
  name: "Treqlio",
  description:
    "Treqlio is a KPI management platform for businesses that have outgrown spreadsheets. It helps founders, HR managers and operations managers organize, assign, track and review business KPIs in one structured workspace. Treqlio is currently in development.",
  url: import.meta.env.VITE_APP_URL ?? "https://treqlio.com",
  ogImage: "/images/og.png",
  creator: "@treqlio",
  keywords: [
    "KPI management platform",
    "KPI tracking",
    "team performance management",
    "KPI management vs spreadsheets",
  ],
} as const;

export type SiteConfig = typeof siteConfig;
