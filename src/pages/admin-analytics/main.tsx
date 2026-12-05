import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@/styles/bootstrap";
import AdminAnalyticsPage from "./AdminAnalyticsPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AdminAnalyticsPage />
  </StrictMode>
);
