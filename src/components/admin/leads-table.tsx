import * as React from "react";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebounce } from "@/hooks";
import {
  getLeads,
  getLeadsExportUrl,
  type DashboardRangeQuery,
  type LeadRecord,
} from "@/services/admin";

export function LeadsTable({ range }: { range: DashboardRangeQuery }) {
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [leads, setLeads] = React.useState<LeadRecord[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setError(null);
    getLeads(range, debouncedSearch)
      .then((result) => {
        if (!cancelled) setLeads(result.leads);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [range, debouncedSearch]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-foreground text-lg font-semibold">Leads</h2>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Search name, email, company"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-64"
          />
          <Button variant="outline" size="sm" asChild>
            <a href={getLeadsExportUrl(range, debouncedSearch)}>
              <Download className="size-3.5" />
              Export CSV
            </a>
          </Button>
        </div>
      </div>

      {error && <p className="text-destructive text-sm">{error}</p>}

      <div className="rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Date (IST)</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.map((lead) => (
              <TableRow key={lead.leadId}>
                <TableCell>{lead.name}</TableCell>
                <TableCell>{lead.email}</TableCell>
                <TableCell>{lead.role}</TableCell>
                <TableCell>{lead.company || "—"}</TableCell>
                <TableCell className="font-mono text-xs">{lead.submittedAt}</TableCell>
                <TableCell>{lead.utmSource || "direct"}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{lead.status || "New"}</Badge>
                </TableCell>
              </TableRow>
            ))}
            {leads.length === 0 && !error && (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground text-center py-8">
                  No leads in this range.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-muted-foreground text-xs">
        Lead status is edited directly in the Early Access Leads Google Sheet, which stays the
        system of record.
      </p>
    </div>
  );
}
