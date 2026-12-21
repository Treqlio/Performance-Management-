import { StrictMode, type ReactNode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";

import { initOptionalTags } from "./optional-tags";

/**
 * Mounts a public marketing page. In production its HTML was prerendered
 * at build time (scripts/prerender.mjs), so React hydrates that markup in
 * place. In `npm run dev` the root is empty, so it renders from scratch.
 * The tree here must stay identical to src/entry-server.tsx.
 */
export function mountPage(page: ReactNode): void {
  // First, so a returning visitor's saved choice is in force before the
  // page's own effects track anything.
  initOptionalTags();
  const root = document.getElementById("root")!;
  const app = <StrictMode>{page}</StrictMode>;
  if (root.hasChildNodes()) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
