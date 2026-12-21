/**
 * Schema.org JSON-LD, generated from src/content/ at build time. Used only
 * by the prerender entry (src/entry-server.tsx); scripts/prerender.mjs
 * writes it into each page's <head>, so it's in the static HTML.
 */
import { faqs } from "@/content/faq";
import { organization, socialLinks } from "@/content/site";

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

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${organization.url}#website`,
  name: organization.name,
  url: organization.url,
  publisher: { "@id": organizationId },
};

/** Google limits FAQ rich results to a few kinds of site, so this may not
 *  show a snippet, but it's accurate markup that other crawlers can parse. */
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

/** JSON-LD blocks for a page, by its dist-relative HTML file. */
export function jsonLdFor(file: string): object[] {
  if (file === "404.html") return [];
  const siteWide = [organizationJsonLd, websiteJsonLd];
  return file === "index.html" ? [...siteWide, faqJsonLd] : siteWide;
}
