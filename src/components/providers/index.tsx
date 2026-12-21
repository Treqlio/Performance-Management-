import { ThemeProvider } from "./theme-provider";

interface ProvidersProps {
  children: React.ReactNode;
}

/**
 * Root provider tree. Add new context providers here in dependency order.
 * Keeping this in a dedicated file avoids making the root layout a client component.
 *
 * `forcedTheme="light"` pins the site to its one supported theme. There is
 * no light/dark toggle anywhere in this UI — `enableSystem` previously left
 * next-themes free to read the device's OS-level `prefers-color-scheme` and
 * add globals.css's `.dark` overrides on top of it, which is why a phone
 * with system dark mode on (including inside the Instagram/Facebook in-app
 * browser, which inherits that OS setting) rendered an almost-black page
 * while a desktop in light mode did not — the same site, two unrelated
 * themes, by accident rather than design.
 *
 * No `disableTransitionOnChange`: the theme never changes, and that option
 * injects a <style> on every load, which the CSP would block.
 */
export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider attribute="class" forcedTheme="light">
      {children}
    </ThemeProvider>
  );
}
