import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@/styles/bootstrap";
import AdminLoginPage from "./AdminLoginPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AdminLoginPage />
  </StrictMode>
);
