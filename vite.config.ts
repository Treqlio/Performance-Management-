import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      // Vite multi-page app: one HTML entry per real route. No client-side
      // router — each of these is a full page load, matching how the
      // previous Next.js app served /, /about, /contact, /privacy, /terms.
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        about: fileURLToPath(new URL("./about/index.html", import.meta.url)),
        contact: fileURLToPath(
          new URL("./contact/index.html", import.meta.url)
        ),
        product: fileURLToPath(
          new URL("./product/index.html", import.meta.url)
        ),
        kpiVsSpreadsheets: fileURLToPath(
          new URL(
            "./kpi-management-vs-spreadsheets/index.html",
            import.meta.url
          )
        ),
        whatIsKpiManagement: fileURLToPath(
          new URL("./what-is-kpi-management/index.html", import.meta.url)
        ),
        privacy: fileURLToPath(
          new URL("./privacy/index.html", import.meta.url)
        ),
        terms: fileURLToPath(new URL("./terms/index.html", import.meta.url)),
        notFound: fileURLToPath(new URL("./404.html", import.meta.url)),
        adminAnalytics: fileURLToPath(
          new URL("./admin/index.html", import.meta.url)
        ),
        adminLogin: fileURLToPath(
          new URL("./admin/login/index.html", import.meta.url)
        ),
      },
    },
  },
});
