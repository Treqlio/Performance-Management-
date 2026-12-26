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
    "Treqlio is a KPI management platform for businesses that have outgrown spreadsheets. It helps founders, HR managers and operations managers organize, assign, track and review business KPIs in one structured workspace. Treqlio is currently in development.",
  email: contactContent.email,
};
