import * as React from "react";
import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

interface RefreshButtonProps {
  onRefresh: () => Promise<void>;
  lastRefreshedAt: string | null;
}

export function RefreshButton({ onRefresh, lastRefreshedAt }: RefreshButtonProps) {
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  async function handleClick() {
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {lastRefreshedAt && (
        <span className="text-muted-foreground text-xs">
          Last refreshed {new Date(lastRefreshedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST
        </span>
      )}
      <Button variant="outline" size="sm" onClick={handleClick} disabled={isRefreshing}>
        <RefreshCw className={isRefreshing ? "size-3.5 animate-spin" : "size-3.5"} />
        Refresh
      </Button>
    </div>
  );
}
