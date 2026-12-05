import { Mail, Clock } from "lucide-react";

import { MarketingLayout } from "@/components/layout/marketing-layout";
import { contactContent } from "@/content/contact";
import { ContactForm } from "@/components/marketing/contact-form";
import { trackEvent } from "@/utils/analytics";

function ContactPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto grid max-w-5xl gap-12 px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:px-[var(--spacing-gutter-lg)]">
        <div>
          <p className="text-primary text-sm font-medium">
            {contactContent.eyebrow}
          </p>
          <h1 className="text-foreground mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
            {contactContent.title}
          </h1>
          <p className="text-muted-foreground mt-5 text-lg">
            {contactContent.intro}
          </p>

          <div className="mt-8 flex flex-col gap-4">
            <a
              href={`mailto:${contactContent.email}`}
              onClick={() =>
                trackEvent("outbound_link_click", {
                  href: `mailto:${contactContent.email}`,
                })
              }
              className="text-foreground hover:text-primary focus-visible:ring-ring flex items-center gap-3 rounded-sm text-sm font-medium focus-visible:outline-none focus-visible:ring-2"
            >
              <Mail className="text-muted-foreground size-4" aria-hidden="true" />
              {contactContent.email}
            </a>
            <p className="text-muted-foreground flex items-center gap-3 text-sm">
              <Clock className="size-4" aria-hidden="true" />
              {contactContent.responseTime}
            </p>
          </div>
        </div>

        <ContactForm />
      </div>
    </MarketingLayout>
  );
}

export default ContactPage;
