import type { FooterLinkColumn } from "./types";

export const footerTagline =
  "The KPI management platform for businesses that have outgrown spreadsheets.";

export const footerColumns: FooterLinkColumn[] = [
  {
    title: "Product",
    links: [
      { label: "Product overview", href: "/product/" },
      { label: "Who it's for", href: "/#who-its-for" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Guides",
    links: [
      { label: "What is KPI management?", href: "/what-is-kpi-management/" },
      {
        label: "KPI management vs spreadsheets",
        href: "/kpi-management-vs-spreadsheets/",
      },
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
