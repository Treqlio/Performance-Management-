import * as React from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { getConfig, updateConfig, type AdminConfig } from "@/services/admin";

export function SettingsSection() {
  const [config, setConfig] = React.useState<AdminConfig | null>(null);
  const [status, setStatus] = React.useState<"idle" | "saving" | "saved" | "error">("idle");

  React.useEffect(() => {
    getConfig()
      .then(setConfig)
      .catch(() => setStatus("error"));
  }, []);

  async function handleSave() {
    if (!config) return;
    setStatus("saving");
    try {
      const saved = await updateConfig({
        publicStatsEnabled: config.publicStatsEnabled,
        publicStatsTitle: config.publicStatsTitle,
        publicStatsDescription: config.publicStatsDescription,
      });
      setConfig(saved);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  if (!config) return null;

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-foreground text-lg font-semibold">Settings</h2>

      <Card>
        <CardHeader>
          <CardTitle>Public statistics section</CardTitle>
          <CardDescription>
            When enabled, a small section on the live site shows approved aggregate milestones
            (e.g. "X companies joined early access"). It never shows individual leads or raw
            event data, and hides a metric automatically if there isn't enough data yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="public-stats-toggle">Show public statistics on the live site</Label>
            <Switch
              id="public-stats-toggle"
              checked={config.publicStatsEnabled}
              onCheckedChange={(checked) =>
                setConfig({ ...config, publicStatsEnabled: checked })
              }
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="public-stats-title">Section title</Label>
            <Input
              id="public-stats-title"
              value={config.publicStatsTitle}
              onChange={(event) => setConfig({ ...config, publicStatsTitle: event.target.value })}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="public-stats-description">Section description</Label>
            <Textarea
              id="public-stats-description"
              value={config.publicStatsDescription}
              onChange={(event) =>
                setConfig({ ...config, publicStatsDescription: event.target.value })
              }
            />
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={handleSave} disabled={status === "saving"}>
              {status === "saving" ? "Saving..." : "Save settings"}
            </Button>
            {status === "saved" && <span className="text-sm text-success-700">Saved.</span>}
            {status === "error" && (
              <span className="text-destructive text-sm">Couldn't save. Try again.</span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
