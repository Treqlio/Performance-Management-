import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { faqs, faqHeading } from "@/content/faq";

export function Faq() {
  return (
    <section id="faq" className="border-border scroll-mt-24 border-t">
      <div className="mx-auto max-w-5xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <div>
            <p className="text-primary text-sm font-medium">
              {faqHeading.eyebrow}
            </p>
            <h2 className="text-foreground mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
              {faqHeading.title}
            </h2>
          </div>

          <Accordion type="single" collapsible className="mt-10 lg:mt-0">
            {faqs.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger className="py-6 text-lg font-medium sm:text-xl">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="pb-6 text-base">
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
