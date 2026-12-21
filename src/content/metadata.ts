import { siteConfig } from "@/config/site";

/**
 * Metadata for the marketing home page specifically. Kept separate from
 * src/config/site.ts (the site-wide defaults) so page-level SEO copy can be
 * tuned without touching global config. Consumed directly by index.html
 * (hand-written <head> tags) rather than a framework metadata API — there
 * is no server to generate it at request/build time in a static Vite app.
 */
export const landingMetadata = {
  title: "Treqlio: KPI management platform beyond spreadsheets",
  description: siteConfig.description,
  canonical: siteConfig.url,
};
