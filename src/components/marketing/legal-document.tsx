import type { LegalDocument } from "@/content/legal";

export function LegalDocumentView({ document }: { document: LegalDocument }) {
  return (
    <article className="mx-auto max-w-3xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
      <header>
        <h1 className="text-foreground text-3xl font-medium tracking-tight sm:text-4xl">
          {document.title}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Last updated: {document.lastUpdated}
        </p>
        <p className="text-muted-foreground mt-6 text-lg">{document.intro}</p>
      </header>

      <div className="mt-10 flex flex-col gap-10">
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-foreground text-xl font-semibold">
              {section.heading}
            </h2>
            <div className="mt-3 flex flex-col gap-3">
              {section.body.map((paragraph, index) => (
                <p
                  key={index}
                  className="text-muted-foreground text-sm leading-relaxed"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
