import { Mail, Clock } from "lucide-react";

import { MarketingLayout } from "@/components/layout/marketing-layout";
import { Button } from "@/components/ui/button";
import { contactContent, contactPanel } from "@/content/contact";
import { trackEvent } from "@/utils/analytics";

const mailto = `mailto:${contactContent.email}`;
const trackEmailClick = () =>
  trackEvent("outbound_link_click", { href: mailto });

function ContactPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto grid max-w-5xl gap-12 px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:px-[var(--spacing-gutter-lg)]">
        <div>
          <p className="text-sm font-medium text-primary">
            {contactContent.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
            {contactContent.title}
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            {contactContent.intro}
          </p>

          <div className="mt-8 flex flex-col gap-4">
            <a
              href={mailto}
              onClick={trackEmailClick}
              className="flex items-center gap-3 rounded-sm text-sm font-medium text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Mail
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              {contactContent.email}
            </a>
            <p className="flex items-center gap-3 text-sm text-muted-foreground">
              <Clock className="size-4" aria-hidden="true" />
              {contactContent.responseTime}
            </p>
          </div>
        </div>

        <div className="self-start rounded-[var(--radius-lg)] border border-border bg-card p-6 shadow-card sm:p-8">
          <h2 className="text-xl font-semibold text-foreground">
            {contactPanel.title}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {contactPanel.description}
          </p>
          <Button asChild size="lg" className="mt-5 w-full sm:w-auto">
            <a
              href={`${mailto}?subject=${encodeURIComponent(contactPanel.subject)}`}
              onClick={trackEmailClick}
            >
              <Mail aria-hidden="true" />
              {contactPanel.button}
            </a>
          </Button>

          <h3 className="mt-8 text-sm font-semibold text-foreground">
            {contactPanel.hintsTitle}
          </h3>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
            {contactPanel.hints.map((hint) => (
              <li key={hint}>{hint}</li>
            ))}
          </ul>

          <p className="mt-8 border-t border-border pt-5 text-sm text-muted-foreground">
            {contactPanel.waitlist.text}{" "}
            <a
              href={contactPanel.waitlist.link.href}
              className="rounded-sm text-primary underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {contactPanel.waitlist.link.label}
            </a>
          </p>
        </div>
      </div>
    </MarketingLayout>
  );
}

export default ContactPage;
