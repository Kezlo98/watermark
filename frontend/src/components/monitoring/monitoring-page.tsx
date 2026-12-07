import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOverviewData } from "@/components/dashboard/overview-data";
import { AlertHistoryTab } from "./alert-history-tab";
import { MonitoringConfigTab } from "./monitoring-config-tab";
import { GroupsByLagCard } from "./groups-by-lag-card";
import { TopicsByLagCard } from "./topics-by-lag-card";
import { TrackedLagChart } from "./tracked-lag-chart";
import { RefreshIntervalPicker } from "./refresh-interval-picker";
import { useSettingsStore } from "@/store/settings";
import { useLagAlertsStore } from "@/store/lag-alerts";
import { formatNumber } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

export function MonitoringPage() {
  const activeClusterId = useSettingsStore((s) => s.activeClusterId);
  const { loadConfig, alerts } = useLagAlertsStore();
  const [configOpen, setConfigOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const { groups, derived, threshold } = useOverviewData();

  useEffect(() => {
    if (activeClusterId) loadConfig(activeClusterId);
  }, [activeClusterId, loadConfig]);

  const unreadAlertsCount = alerts.filter((a) => !a.read).length;
  const over = derived?.falling.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-[min(480px,100%)] flex-1 flex-col gap-1.5">
          <p className="text-[13px] text-foreground-secondary">Monitoring</p>
          {!derived ? (
            <Skeleton className="h-9 w-full max-w-md" />
          ) : (
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-foreground tabular-nums">
              {over === 0
                ? "Nothing is over your alert threshold"
                : `${over === 1 ? "1 group is" : `${formatNumber(over)} groups are`} over your alert threshold`}
            </h1>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshIntervalPicker />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" size="icon-lg" aria-label="Alert notifications" className="relative" onClick={() => setHistoryOpen(true)}>
                <Icon name="bell" className="size-4" aria-hidden />
                {unreadAlertsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-semantic-red px-1 font-mono text-xs font-medium leading-none tabular-nums text-white">
                    {unreadAlertsCount}
                  </span>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Alert notifications</TooltipContent>
          </Tooltip>
          <Button type="button" variant="outline" size="lg" onClick={() => setConfigOpen(true)}>
            <Icon name="settings" className="size-4" aria-hidden />
            Alert rules
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] gap-4">
        <GroupsByLagCard active={derived?.active} threshold={threshold} />
        <TopicsByLagCard />
      </div>

      <TrackedLagChart groups={groups} threshold={threshold} onOpenConfig={() => setConfigOpen(true)} />

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-4xl bg-card border border-border p-6 flex flex-col gap-4 max-h-[85vh]">
          <DialogHeader className="border-b border-border pb-4 shrink-0 -mx-6 px-6 -mt-2">
            <DialogTitle className="text-lg font-medium flex items-center gap-2">
              <Icon name="bell" className="size-5" tone="muted" />
              Alert notifications
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto min-h-0 pt-2 pb-2">
            <AlertHistoryTab />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="max-w-2xl bg-card border border-border p-6 flex flex-col gap-4 max-h-[85vh]">
          <DialogHeader className="border-b border-border pb-4 shrink-0 -mx-6 px-6 -mt-2">
            <DialogTitle className="text-lg font-medium">Alert rules and monitoring</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto min-h-0 pt-2 pb-2">
            <MonitoringConfigTab />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
