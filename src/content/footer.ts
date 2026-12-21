import type { FooterLinkColumn } from "./types";

export const footerTagline =
  "The KPI system for HR teams and the managers they work with.";

export const footerColumns: FooterLinkColumn[] = [
  {
    title: "Product",
    links: [
      { label: "Product", href: "/#product-story" },
      { label: "For HR", href: "/#who-its-for" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about/" },
      { label: "Contact", href: "/contact/" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "/privacy/" },
      { label: "Terms of service", href: "/terms/" },
    ],
  },
];

/** Rendered as "© {year} {copyrightHolder}". The year is split out so the
 *  footer can mark just that span as allowed to differ between the
 *  prerendered HTML (build year) and the browser (visitor's year). */
export const footerLegal = {
  copyrightYear: new Date().getFullYear(),
  copyrightHolder: "Treqlio. All rights reserved.",
};
