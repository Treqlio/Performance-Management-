import { footerColumns, footerTagline, footerLegal } from "@/content/footer";
import { socialLinks, type SocialLink } from "@/content/site";
import { trackEvent } from "@/utils/analytics";

/** Inline because lucide-react has no brand icons. Decorative: each link
 *  carries its own aria-label. */
const SOCIAL_ICONS: Record<SocialLink["id"], React.ReactNode> = {
  linkedin: (
    <path
      fill="currentColor"
      d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
    />
  ),
  instagram: (
    <g fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="1" y="1" width="22" height="22" rx="6" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="18" cy="6" r="1.25" fill="currentColor" stroke="none" />
    </g>
  ),
};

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
            {/* 40px tap targets; the negative margin lines the 20px icons
                up with the text above. */}
            <ul className="-ml-2.5 mt-2 flex">
              {socialLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={link.label}
                    className="text-muted-foreground hover:text-brand focus-visible:text-brand focus-visible:ring-ring flex size-10 items-center justify-center rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-2"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width={20}
                      height={20}
                      aria-hidden="true"
                    >
                      {SOCIAL_ICONS[link.id]}
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {footerColumns.map((column) => (
            <div key={column.title}>
              <h2 className="text-foreground text-sm font-semibold">
                {column.title}
              </h2>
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
