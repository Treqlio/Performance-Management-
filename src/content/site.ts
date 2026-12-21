import { contactContent } from "./contact";

export interface SocialLink {
  id: "linkedin" | "instagram";
  /** Accessible name of the footer icon link. */
  label: string;
  href: string;
}

/** Treqlio's official profiles: the footer icons and the Organization
 *  structured data ("sameAs") both read from here. */
export const socialLinks: SocialLink[] = [
  {
    id: "linkedin",
    label: "Treqlio on LinkedIn",
    href: "https://www.linkedin.com/company/treqlio/",
  },
  {
    id: "instagram",
    label: "Treqlio on Instagram",
    href: "https://www.instagram.com/treqlio/",
  },
];

/** Facts about Treqlio published as structured data on every page (see
 *  src/structured-data.ts). Only add properties that are true today. */
export const organization = {
  name: "Treqlio",
  url: "https://treqlio.com/",
  logo: "https://treqlio.com/images/logo-mark.png",
  description:
    "Treqlio is a KPI management system for HR teams and managers. Set, assign, track and review employee and team KPIs in one place instead of spreadsheets and manual follow-ups.",
  email: contactContent.email,
};
