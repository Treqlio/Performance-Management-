import type { NavLink } from "./types";

export const primaryNavLinks: NavLink[] = [
  { label: "Product", href: "/#product-story" },
  { label: "For HR", href: "/#who-its-for" },
  { label: "FAQ", href: "/#faq" },
];

/**
 * Treqlio is in development, not yet available — there's no self-serve
 * login yet, so the only primary action is joining early access. Keep this
 * to a single CTA; don't add a second nav item here.
 */
export const navCta = {
  signup: { label: "Join Early Access", href: "/#waitlist" },
};
