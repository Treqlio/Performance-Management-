import * as React from "react";

import { AdminShell, type DashboardTab } from "@/components/admin/admin-shell";
import { DateRangeControl } from "@/components/admin/date-range-control";
import { OverviewSection } from "@/components/admin/overview-section";
import { TrafficSection } from "@/components/admin/traffic-section";
import { BehaviourSection } from "@/components/admin/behaviour-section";
import { FunnelSection } from "@/components/admin/funnel-section";
import { LeadsTable } from "@/components/admin/leads-table";
import { SettingsSection } from "@/components/admin/settings-section";
import { getSession, type DashboardRangeQuery } from "@/services/admin";
import { useSyntheticModeDevTools } from "@/hooks";

function AdminAnalyticsPage() {
  const [tab, setTab] = React.useState<DashboardTab>("overview");
  const [range, setRange] = React.useState<DashboardRangeQuery>({ range: "7d" });

  useSyntheticModeDevTools();

  // admin/_middleware.ts already blocks this page server-side when there's
  // no valid session — this client check only covers a session that
  // expires WHILE the dashboard is already open in the tab.
  React.useEffect(() => {
    getSession().then((session) => {
      if (!session.authenticated) window.location.href = "/admin/login/";
    });
  }, []);

  return (
    <AdminShell activeTab={tab} onTabChange={setTab}>
      <div className="flex flex-col gap-6">
        {tab !== "settings" && <DateRangeControl value={range} onChange={setRange} />}

        {tab === "overview" && <OverviewSection range={range} />}
        {tab === "traffic" && <TrafficSection range={range} />}
        {tab === "behaviour" && <BehaviourSection range={range} />}
        {tab === "funnel" && <FunnelSection range={range} />}
        {tab === "leads" && <LeadsTable range={range} />}
        {tab === "settings" && <SettingsSection />}
      </div>
    </AdminShell>
  );
}

export default AdminAnalyticsPage;
