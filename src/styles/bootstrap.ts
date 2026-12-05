/**
 * Side-effect-only imports every page entry needs: variable fonts + the
 * Tailwind/design-token stylesheet. Centralized so each Vite MPA entry
 * (main.tsx, pages/*\/main.tsx) only needs one import instead of four.
 */
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@/styles/globals.css";
