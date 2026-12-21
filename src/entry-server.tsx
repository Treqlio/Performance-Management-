/**
 * Build-time prerender entry (not shipped to the browser). Built with
 * `vite build --ssr` into dist-ssr/ and called by scripts/prerender.mjs,
 * which writes each page's markup into the matching dist/**.html.
 *
 * Each tree must stay identical to the client's mountPage(<Page />) in the
 * page's main.tsx, or hydration will mismatch. The admin pages are not
 * listed: they're behind a login, noindex, and still render client-side.
 */
import { StrictMode, type ReactNode } from "react";
import { prerenderToNodeStream } from "react-dom/static";

import App from "@/App";
import AboutPage from "@/pages/about/AboutPage";
import ContactPage from "@/pages/contact/ContactPage";
import KpiVsSpreadsheetsPage from "@/pages/kpi-vs-spreadsheets/KpiVsSpreadsheetsPage";
import PrivacyPage from "@/pages/privacy/PrivacyPage";
import ProductPage from "@/pages/product/ProductPage";
import TermsPage from "@/pages/terms/TermsPage";
import NotFoundPage from "@/pages/not-found/NotFoundPage";
import WhatIsKpiManagementPage from "@/pages/what-is-kpi-management/WhatIsKpiManagementPage";

// For scripts/prerender.mjs: the structured data to write into each page,
// and the FAQ source it checks the result against.
export { faqsFor, jsonLdFor } from "@/structured-data";

/** dist-relative HTML file -> page component. */
export const pages: Record<string, () => ReactNode> = {
  "index.html": () => <App />,
  "about/index.html": () => <AboutPage />,
  "contact/index.html": () => <ContactPage />,
  "product/index.html": () => <ProductPage />,
  "kpi-management-vs-spreadsheets/index.html": () => <KpiVsSpreadsheetsPage />,
  "what-is-kpi-management/index.html": () => <WhatIsKpiManagementPage />,
  "privacy/index.html": () => <PrivacyPage />,
  "terms/index.html": () => <TermsPage />,
  "404.html": () => <NotFoundPage />,
};

/** Renders a page to static HTML. Unlike renderToString, this waits for
 *  lazy() components (e.g. the waitlist form) so their markup is included
 *  instead of their Suspense fallback. Errors reject the promise. */
export async function render(file: string): Promise<string> {
  const page = pages[file];
  if (!page) throw new Error(`No prerender entry for ${file}`);

  const errors: unknown[] = [];
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>{page()}</StrictMode>,
    {
      onError: (error) => void errors.push(error),
      // React outlines any Suspense boundary that lands after this many
      // bytes into a hidden segment plus inline <script>s that move it
      // into place (a streaming optimization). A static file isn't
      // streamed, so keep every boundary inline as plain markup.
      progressiveChunkSize: Number.POSITIVE_INFINITY,
    }
  );
  let html = "";
  for await (const chunk of prelude) html += chunk.toString();
  if (errors.length) throw errors[0];
  return html;
}
