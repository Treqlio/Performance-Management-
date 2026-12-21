import * as React from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { faqGuides, faqs, faqHeading } from "@/content/faq";

/** Fallback for clearing `closing` if no close animation runs (e.g. CSS
 *  animations disabled); a bit longer than the 0.2s accordion-up. */
const CLOSE_ANIMATION_FALLBACK_MS = 400;

export function Faq() {
  // Every answer stays in the DOM (forceMount), so all of them are in the
  // prerendered HTML and the rendered page for crawlers. Radix doesn't hide
  // force-mounted panels on its own, so closed answers get `hidden` here,
  // applied only after their close animation has finished.
  const [open, setOpen] = React.useState("");
  const [closing, setClosing] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (closing === null) return;
    const timer = setTimeout(
      () => setClosing(null),
      CLOSE_ANIMATION_FALLBACK_MS
    );
    return () => clearTimeout(timer);
  }, [closing]);

  function handleValueChange(value: string) {
    if (open && open !== value) setClosing(open);
    setOpen(value);
  }

  return (
    <section id="faq" className="scroll-mt-24 border-t border-border">
      <div className="mx-auto max-w-5xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <div>
            <p className="text-sm font-medium text-primary">
              {faqHeading.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              {faqHeading.title}
            </h2>
            <ul className="mt-5 flex flex-col gap-2.5">
              {faqGuides.map((guide) => (
                <li key={guide.href}>
                  <a
                    href={guide.href}
                    className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {guide.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <Accordion
            type="single"
            collapsible
            value={open}
            onValueChange={handleValueChange}
            className="mt-10 lg:mt-0"
          >
            {faqs.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger className="py-6 text-lg font-medium sm:text-xl">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent
                  forceMount
                  hidden={item.question !== open && item.question !== closing}
                  onAnimationEnd={() => {
                    if (closing === item.question) setClosing(null);
                  }}
                  className="pb-6 text-base"
                >
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}
