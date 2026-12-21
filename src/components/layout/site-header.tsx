import * as React from "react";
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { primaryNavLinks, navCta } from "@/content/nav";
import { trackEvent } from "@/utils/analytics";

/**
 * The CTA's href is "/#waitlist" so it still reaches the form from other
 * pages. On the homepage, though, following it would reload the page
 * whenever the URL has a query string (e.g. ?utm_source=…), because
 * "/#waitlist" drops the query and so points at a different document. When
 * the form is on this page, scroll to it in place instead. scrollIntoView()
 * with no options follows the same CSS as the hero's "#waitlist" link: the
 * smooth `scroll-behavior` (off under reduced motion) and `scroll-mt-24`.
 * The scroll starts on the next frame because the mobile menu closes in
 * the same click, and that re-render cancels a scroll begun synchronously.
 * Modified clicks (new tab/window) keep the browser's default.
 */
function scrollToWaitlistIfPresent(event: React.MouseEvent<HTMLAnchorElement>) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const waitlist = document.getElementById("waitlist");
  if (!waitlist) return;
  event.preventDefault();
  requestAnimationFrame(() => waitlist.scrollIntoView());
}

export function SiteHeader() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  // A continuous 0–1 value over the first 150px of scroll — used to fade
  // the header's hairline border/shadow in gradually instead of snapping
  // it on at a fixed pixel. Every page (including the Hero, now a light
  // surface like the rest of the site) uses the same light header
  // treatment, so there's no per-page dark/light branching to track here.
  const [scrollProgress, setScrollProgress] = React.useState(0);

  const closeMobileMenu = React.useCallback(
    () => setIsMobileMenuOpen(false),
    []
  );

  React.useEffect(() => {
    const onScroll = () =>
      setScrollProgress(Math.min(window.scrollY / 150, 1));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileMenuOpen]);

  return (
    <header className="bg-background/80 fixed inset-x-0 top-0 z-50 border-transparent backdrop-blur-md transition-colors duration-200">
      <span
        aria-hidden="true"
        className="border-border shadow-card pointer-events-none absolute inset-0 border-b"
        style={{ opacity: scrollProgress }}
      />
      {/* Three-column grid so the nav links sit at the true center of the
          bar regardless of how wide the logo or CTA are, matching the
          reference's logo-left / links-centered / CTA-right composition. */}
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-[var(--spacing-gutter)] lg:px-[var(--spacing-gutter-lg)]">
        <a
          href="/"
          className="focus-visible:ring-ring flex items-center gap-2 justify-self-start rounded-sm focus-visible:outline-none focus-visible:ring-2"
          aria-label="Treqlio home"
        >
          <img
            src="/images/logo-mark-56.webp"
            srcSet="/images/logo-mark-56.webp 2x, /images/logo-mark-112.webp 4x"
            alt=""
            width={28}
            height={28}
          />
          <span className="font-display text-foreground text-lg font-semibold tracking-tight">
            Treqlio
          </span>
        </a>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {primaryNavLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() =>
                trackEvent("navigation_click", {
                  label: link.label,
                  href: link.href,
                })
              }
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* `col-start-3` pins this to the grid's third track explicitly.
            Without it, CSS Grid auto-placement skips the `<nav>` entirely
            below md (it's `display:none`, so it isn't a grid item at all)
            and auto-places this wrapper into the *second* track instead of
            the third — the hamburger ends up stranded near the center of
            the header on mobile, with a large empty gap to its right,
            instead of flush against the right edge. */}
        <div className="col-start-3 flex items-center justify-self-end gap-2">
          <div className="hidden md:block">
            <Button asChild size="sm">
              <a
                href={navCta.signup.href}
                onClick={(event) => {
                  trackEvent("early_access_cta_click", { location: "nav" });
                  scrollToWaitlistIfPresent(event);
                }}
              >
                {navCta.signup.label}
              </a>
            </Button>
          </div>

          <button
            type="button"
            className="text-foreground focus-visible:ring-ring flex h-11 w-11 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 md:hidden"
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-nav"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            onClick={() => setIsMobileMenuOpen((open) => !open)}
          >
            {isMobileMenuOpen ? (
              <X className="size-5" />
            ) : (
              <Menu className="size-5" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.nav
            id="mobile-nav"
            aria-label="Primary"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
            className="border-border bg-background overflow-hidden border-b md:hidden"
          >
            <div className="flex flex-col gap-1 px-[var(--spacing-gutter)] py-4">
              {primaryNavLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => {
                    trackEvent("navigation_click", {
                      label: link.label,
                      href: link.href,
                    });
                    closeMobileMenu();
                  }}
                  className="text-foreground hover:bg-accent focus-visible:ring-ring rounded-md px-2 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2"
                >
                  {link.label}
                </a>
              ))}
              <div className="border-border mt-2 flex flex-col gap-2 border-t pt-4">
                <Button asChild size="lg">
                  <a
                    href={navCta.signup.href}
                    onClick={(event) => {
                      trackEvent("early_access_cta_click", { location: "nav" });
                      scrollToWaitlistIfPresent(event);
                      closeMobileMenu();
                    }}
                  >
                    {navCta.signup.label}
                  </a>
                </Button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
