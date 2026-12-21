import * as React from "react";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { logout } from "@/services/admin";

export type DashboardTab = "overview" | "traffic" | "behaviour" | "funnel" | "leads" | "settings";

const TABS: { id: DashboardTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "traffic", label: "Traffic" },
  { id: "behaviour", label: "Behaviour" },
  { id: "funnel", label: "Funnel" },
  { id: "leads", label: "Leads" },
  { id: "settings", label: "Settings" },
];

interface AdminShellProps {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  children: React.ReactNode;
}

// Always-dark chrome (sidebar-* tokens, same "Linear/Vercel pattern" the
// design system reserves for exactly this) regardless of the visitor's
// light/dark preference — a deliberate contrast with the public site.
export function AdminShell({ activeTab, onTabChange, children }: AdminShellProps) {
  async function handleLogout() {
    await logout().catch(() => undefined);
    window.location.href = "/admin/login/";
  }

  return (
    <div className="bg-background flex min-h-screen">
      <aside className="bg-sidebar text-sidebar-foreground flex w-56 shrink-0 flex-col border-r border-sidebar-border">
        <div className="flex items-center gap-2 px-5 py-5">
          <img
            src="/images/logo-mark-56.webp"
            srcSet="/images/logo-mark-56.webp 2x, /images/logo-mark-112.webp 4x"
            alt=""
            width={22}
            height={22}
          />
          <span className="font-display text-sm font-semibold tracking-tight text-sidebar-accent-foreground">
            Treqlio Analytics
          </span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Dashboard sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={activeTab === tab.id ? "page" : undefined}
              className={
                activeTab === tab.id
                  ? "rounded-md bg-sidebar-accent px-3 py-2 text-left text-sm font-medium text-sidebar-accent-foreground"
                  : "rounded-md px-3 py-2 text-left text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
              }
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4" />
            Log out
          </Button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-[var(--spacing-panel)] lg:p-[var(--spacing-gutter-lg)]">
        {children}
      </main>
    </div>
  );
}
