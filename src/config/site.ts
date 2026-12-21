export const siteConfig = {
  name: "Treqlio",
  description:
    "Treqlio is a KPI management platform for businesses that have outgrown spreadsheets. Built for founders, HR managers and operations managers. In development.",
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
