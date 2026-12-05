import { lazy, Suspense } from "react";

import { Button } from "@/components/ui/button";
import { ctaSection } from "@/content/cta";
import { trackEvent } from "@/utils/analytics";

// Code-split the form (and its zod dependency) out of the main homepage
// bundle — it's below the fold and not needed until the user scrolls here.
const WaitlistForm = lazy(() =>
  import("@/components/marketing/waitlist-form").then((mod) => ({
    default: mod.WaitlistForm,
  }))
);

function WaitlistFormFallback() {
  return (
    <div aria-hidden="true" className="flex w-full flex-col gap-6">
      <div className="grid gap-5 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-10 animate-pulse rounded-md bg-teal-950/40"
          />
        ))}
      </div>
      <div className="h-11 w-48 animate-pulse rounded-md bg-teal-950/40" />
    </div>
  );
}

export function CtaSection() {
  return (
    <section
      id="waitlist"
      className="border-border scroll-mt-24 border-t-2 border-teal-900 bg-teal-900"
    >
      {/* The second visual bookend after the Hero — copy and form sit
          side by side on desktop rather than stacked in one narrow
          centered column, so the section reads as a confident closing
          statement rather than a generic form panel. Mobile keeps the
          original centered, stacked treatment. */}
      <div className="mx-auto max-w-6xl px-[var(--spacing-gutter)] py-[var(--spacing-section-lg)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="flex flex-col items-center gap-10 text-center lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-16 lg:text-left">
          <div className="flex flex-col items-center gap-6 lg:items-start">
            <h2 className="text-3xl font-medium tracking-tight text-white sm:text-4xl">
              {ctaSection.title}
            </h2>
            <p className="max-w-xl text-lg text-teal-100">
              {ctaSection.description}
            </p>

            <div className="border-teal-800 max-w-lg border-t pt-6">
              <p className="text-sm font-medium text-teal-200">
                {ctaSection.disclosure}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-teal-300/80">
                {ctaSection.honestyNote}
              </p>
            </div>

            <Button
              asChild
              variant="link"
              className="text-teal-200 hover:text-white"
            >
              <a
                href={ctaSection.secondaryCta.href}
                onClick={() =>
                  trackEvent("navigation_click", {
                    label: ctaSection.secondaryCta.label,
                    href: ctaSection.secondaryCta.href,
                  })
                }
              >
                {ctaSection.secondaryCta.label}
              </a>
            </Button>
          </div>

          <div className="w-full">
            <Suspense fallback={<WaitlistFormFallback />}>
              <WaitlistForm />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}
