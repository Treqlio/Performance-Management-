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

export const footerLegal = {
  copyright: `© ${new Date().getFullYear()} Treqlio. All rights reserved.`,
};
