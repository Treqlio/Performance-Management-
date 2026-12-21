import { footerColumns, footerTagline, footerLegal } from "@/content/footer";
import { trackEvent } from "@/utils/analytics";

export function SiteFooter() {
  return (
    <footer className="border-border bg-background border-t">
      {/* Tighter, footer-scale rhythm rather than a full section's worth of
          padding — pt/pb and the gap before the copyright row are each
          noticeably less than a content section, so the footer reads as
          compact and deliberate instead of a mostly-empty block. */}
      <div className="mx-auto max-w-6xl px-[var(--spacing-gutter)] pb-8 pt-14 lg:px-[var(--spacing-gutter-lg)] lg:pt-16">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,auto))] lg:gap-10">
          <div className="max-w-sm sm:col-span-2 lg:col-span-1">
            <a
              href="/"
              className="flex items-center gap-2"
              aria-label="Treqlio home"
            >
              <img
                src="/images/logo-mark-56.webp"
                srcSet="/images/logo-mark-56.webp 2x, /images/logo-mark-112.webp 4x"
                alt=""
                width={24}
                height={24}
              />
              <span className="font-display text-foreground text-base font-semibold tracking-tight">
                Treqlio
              </span>
            </a>
            <p className="text-muted-foreground mt-3 text-sm">
              {footerTagline}
            </p>
          </div>

          {footerColumns.map((column) => (
            <div key={column.title}>
              <h3 className="text-foreground text-sm font-semibold">
                {column.title}
              </h3>
              <ul className="mt-3 flex flex-col gap-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      onClick={() =>
                        trackEvent("navigation_click", {
                          label: link.label,
                          href: link.href,
                        })
                      }
                      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-sm transition-colors focus-visible:outline-none focus-visible:ring-2"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-border mt-8 border-t pt-5">
          <p className="text-muted-foreground text-xs">
            ©{" "}
            {/* The page is prerendered at build time; if a visitor's year
                differs from the build year, keep the static text rather
                than treating it as a hydration error. */}
            <span suppressHydrationWarning>{footerLegal.copyrightYear}</span>{" "}
            {footerLegal.copyrightHolder}
          </p>
        </div>
      </div>
    </footer>
  );
}
