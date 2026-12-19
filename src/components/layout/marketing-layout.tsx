import { useEffect, type ReactNode } from "react";

import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Providers } from "@/components/providers";
import { useScrollDepthTracking } from "@/hooks";
import { trackEvent } from "@/utils/analytics";

export interface MarketingLayoutProps {
  children: ReactNode;
}

/**
 * Shared page shell for every marketing page (landing, about, contact,
 * privacy, terms). Each is its own Vite HTML entry with its own React
 * root, so this replaces what was previously the Next.js (marketing)
 * route-group layout — mounted once per page instead of once per app.
 * Structured data moved to static <script type="application/ld+json">
 * tags in each page's own index.html, so it's guaranteed present even
 * before React hydrates.
 */
export function MarketingLayout({ children }: MarketingLayoutProps) {
  useScrollDepthTracking();

  // One `page_view` per full page load — this is an MPA with no client
  // router, so there's no route-change case to also handle here.
  useEffect(() => {
    trackEvent("page_view", {
      path: window.location.pathname,
      title: document.title,
    });
  }, []);

  // Arriving from another page via a link like "/#waitlist": the browser
  // tries to scroll to the fragment before React has rendered the section,
  // finds nothing and stays at the top. Once this page has rendered, scroll
  // to it ourselves. No options, so it follows the CSS `scroll-behavior`
  // (smooth, but instant under prefers-reduced-motion) and `scroll-mt-*`.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    const frame = requestAnimationFrame(() => target.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <Providers>
      <a
        href="#main-content"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>
      <SiteHeader />
      {/* The header is `fixed`, so every page's content needs top padding
          equal to the header's height or it would sit underneath it. */}
      <main id="main-content" className="pt-16">
        {children}
      </main>
      <SiteFooter />
    </Providers>
  );
}
