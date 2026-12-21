import type { ConsentCategory } from "@/utils/consent";

/** Copy for the privacy banner and settings. Describe only what the site
 *  really does (src/utils/optional-tags.ts), and keep it in step with the
 *  Privacy Policy in ./legal.ts. */
export const consentBanner = {
  title: "Your privacy choices",
  body: "We'd like to use optional tools to see how this site is used: analytics and session replay. They stay off unless you allow them.",
  policyLink: { label: "Privacy Policy", href: "/privacy/" },
  acceptAll: "Accept all",
  rejectOptional: "Reject optional",
  manage: "Manage preferences",
};

export const consentSettings = {
  /** Also the label of the permanent link in the footer. */
  title: "Privacy settings",
  intro:
    "Choose which optional tools this site may use. You can change this at any time from the footer of any page.",
  save: "Save choices",
  close: "Close",
  savedOn: "Choice last saved:",
  note: "Turning an option off stops it from now on and removes its identifiers from this browser. It doesn't erase data already collected; email hello@treqlio.com to ask about that.",
  essential: {
    label: "Essential",
    description:
      "Needed for the site to work: remembering this choice, sending the early-access form and preventing abuse. Always on.",
  },
};

export const consentOptions: {
  id: ConsentCategory;
  label: string;
  description: string;
}[] = [
  {
    id: "analytics",
    label: "Analytics",
    description:
      "Google Analytics and our own usage records: pages viewed, buttons used, approximate location and device type, linked by a random visitor ID.",
  },
  {
    id: "replay",
    label: "Session replay",
    description:
      "Microsoft Clarity recordings and heatmaps: clicks, scrolling and mouse movement on our pages. What you type into forms is hidden.",
  },
];
