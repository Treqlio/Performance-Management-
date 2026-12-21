import type { ReactNode } from "react";

import { MarketingLayout } from "@/components/layout/marketing-layout";
import { Button } from "@/components/ui/button";
import type { ArticleContent, ArticleSection } from "@/content/types";
import { cn } from "@/utils";
import { trackEvent } from "@/utils/analytics";

const COLUMN =
  "mx-auto max-w-3xl px-[var(--spacing-gutter)] lg:px-[var(--spacing-gutter-lg)]";

/** Scrolls sideways on small screens; focusable so keyboards can scroll it. */
function ArticleTable({
  table,
}: {
  table: NonNullable<ArticleSection["table"]>;
}) {
  return (
    <div
      role="region"
      aria-label={table.caption}
      tabIndex={0}
      className="mt-6 overflow-x-auto rounded-[var(--radius-lg)] border border-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <table className="w-full min-w-[36rem] text-left text-sm">
        <caption className="sr-only">{table.caption}</caption>
        <thead className="bg-muted/40">
          <tr>
            {table.head.map((label, index) =>
              label ? (
                <th
                  key={index}
                  scope="col"
                  className="px-4 py-3 font-semibold text-foreground"
                >
                  {label}
                </th>
              ) : (
                <td key={index} />
              )
            )}
          </tr>
        </thead>
        <tbody>
          {table.rows.map(([first, ...rest]) => (
            <tr key={first} className="border-t border-border align-top">
              <th scope="row" className="px-4 py-3 font-medium text-foreground">
                {first}
              </th>
              {rest.map((cell) => (
                <td key={cell} className="px-4 py-3 text-muted-foreground">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ section }: { section: ArticleSection }) {
  return (
    <section>
      <h2 className="text-2xl font-medium tracking-tight text-foreground">
        {section.title}
      </h2>
      {section.paragraphs?.map((text) => (
        <p key={text} className="mt-4 leading-relaxed text-muted-foreground">
          {text}
        </p>
      ))}
      {section.items && (
        <div className="mt-6 flex flex-col gap-6">
          {section.items.map((item) => (
            <div key={item.title} className="border-l-2 border-primary/30 pl-4">
              <h3 className="font-medium text-foreground">{item.title}</h3>
              <p className="mt-1 leading-relaxed text-muted-foreground">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      )}
      {section.table && <ArticleTable table={section.table} />}
      {section.bullets && (
        <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 leading-relaxed text-muted-foreground">
          {section.bullets.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      )}
      {section.note && (
        <p className="mt-4 text-sm text-muted-foreground">{section.note}</p>
      )}
    </section>
  );
}

/** Layout shared by the product overview and the guides. `children` go
 *  between the introduction and the sections, at full page width. */
export function ArticlePage({
  content,
  location,
  children,
}: {
  content: ArticleContent;
  /** Where the early-access button was clicked, for analytics. */
  location: string;
  children?: ReactNode;
}) {
  return (
    <MarketingLayout>
      <div className={cn(COLUMN, "pt-[var(--spacing-section)]")}>
        <p className="text-sm font-medium text-primary">{content.eyebrow}</p>
        <h1 className="mt-3 text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          {content.title}
        </h1>
        <p className="mt-5 text-lg text-muted-foreground">{content.intro}</p>
      </div>

      {children && <div className="mt-16">{children}</div>}

      <div
        className={cn(
          COLUMN,
          "flex flex-col gap-14 pb-[var(--spacing-section)]",
          !children && "pt-14"
        )}
      >
        {content.sections.map((section) => (
          <Section key={section.title} section={section} />
        ))}

        <section>
          <h2 className="text-2xl font-medium tracking-tight text-foreground">
            {content.faqTitle}
          </h2>
          <div className="mt-6 flex flex-col gap-6">
            {content.faqs.map((item) => (
              <div key={item.question}>
                <h3 className="font-medium text-foreground">{item.question}</h3>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[var(--radius-lg)] border border-border bg-muted/40 p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-foreground">
            {content.cta.title}
          </h2>
          <p className="mt-2 text-muted-foreground">{content.cta.body}</p>
          <Button asChild size="lg" className="mt-5">
            <a
              href={content.cta.link.href}
              onClick={() => trackEvent("early_access_cta_click", { location })}
            >
              {content.cta.link.label}
            </a>
          </Button>
        </section>

        <nav aria-labelledby="related-title">
          <h2
            id="related-title"
            className="text-lg font-semibold text-foreground"
          >
            {content.related.title}
          </h2>
          <ul className="mt-3 flex flex-col gap-2.5">
            {content.related.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </MarketingLayout>
  );
}
