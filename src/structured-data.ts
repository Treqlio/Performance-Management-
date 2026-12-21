/**
 * Schema.org JSON-LD, generated from src/content/ at build time. Used only
 * by the prerender entry (src/entry-server.tsx); scripts/prerender.mjs
 * writes it into each page's <head>, so it's in the static HTML.
 */
import { faqs } from "@/content/faq";
import { kpiVsSpreadsheetsContent } from "@/content/kpi-vs-spreadsheets";
import { productContent } from "@/content/product";
import { organization, socialLinks } from "@/content/site";
import type { FaqItem } from "@/content/types";
import { whatIsKpiManagementContent } from "@/content/what-is-kpi-management";

const organizationId = `${organization.url}#organization`;

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": organizationId,
  name: organization.name,
  url: organization.url,
  logo: organization.logo,
  description: organization.description,
  email: organization.email,
  sameAs: socialLinks.map((link) => link.href),
};

const websiteId = `${organization.url}#website`;

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": websiteId,
  name: organization.name,
  url: organization.url,
  publisher: { "@id": organizationId },
};

/** The FAQs shown on each page. A page not listed has none. */
const pageFaqs: Record<string, FaqItem[]> = {
  "index.html": faqs,
  "product/index.html": productContent.faqs,
  "kpi-management-vs-spreadsheets/index.html": kpiVsSpreadsheetsContent.faqs,
  "what-is-kpi-management/index.html": whatIsKpiManagementContent.faqs,
};
export const faqsFor = (file: string): FaqItem[] => pageFaqs[file] ?? [];

/** Google no longer shows FAQ rich results, so this isn't for a snippet. It
 *  states the visible questions and answers for any crawler that parses it. */
const faqJsonLd = (items: FaqItem[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
});

/** More specific types than WebPage, where schema.org has one. */
const pageTypes: Record<string, string> = {
  "about/index.html": "AboutPage",
  "contact/index.html": "ContactPage",
};

/** What a page's own <head> says about it. */
export interface PageHead {
  title: string;
  description: string;
  canonical: string;
}

/** Only the site's own pages about Treqlio are "about" the organization; the
 *  guides are published by it but are about KPI management. */
const guides = [
  "kpi-management-vs-spreadsheets/index.html",
  "what-is-kpi-management/index.html",
];

const webPageJsonLd = (file: string, head: PageHead) => ({
  "@context": "https://schema.org",
  "@type": pageTypes[file] ?? "WebPage",
  "@id": `${head.canonical}#webpage`,
  url: head.canonical,
  name: head.title,
  description: head.description,
  inLanguage: "en-US",
  isPartOf: { "@id": websiteId },
  publisher: { "@id": organizationId },
  ...(guides.includes(file) ? {} : { about: { "@id": organizationId } }),
});

/** JSON-LD blocks for a page, by its dist-relative HTML file. Its
 *  BreadcrumbList is written directly in the page's own HTML. */
export function jsonLdFor(file: string, head: PageHead): object[] {
  if (file === "404.html") return [];
  const items = faqsFor(file);
  return [
    organizationJsonLd,
    websiteJsonLd,
    webPageJsonLd(file, head),
    ...(items.length ? [faqJsonLd(items)] : []),
  ];
}
