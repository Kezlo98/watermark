import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useAlertRefreshPrefs, REFRESH_INTERVALS } from "@/hooks/use-alert-refresh-prefs";
import { useRefreshCountdown } from "@/hooks/use-refresh-countdown";
import { cn } from "@/lib/utils";

function formatInterval(ms: number): string {
  return REFRESH_INTERVALS.find((i) => i.value === ms)?.label ?? `${Math.round(ms / 1000)}s`;
}

/** Global auto-refresh status + pause/resume, driven by the shared auto-refresh prefs. */
export function HeaderLiveStatus() {
  const { enabled, intervalMs, toggle } = useAlertRefreshPrefs();
  // Mounted in the header so the timer runs on every page, not just Monitoring.
  useRefreshCountdown(intervalMs, enabled);
  const action = enabled ? "Pause auto-refresh" : "Resume auto-refresh";

  return (
    <>
      <span role="status" className="hidden items-center gap-2 text-[13px] text-foreground-secondary min-[860px]:flex">
        <span aria-hidden className={cn("size-[7px] rounded-full", enabled ? "bg-data" : "bg-muted-foreground")} />
        {enabled ? `Refreshing every ${formatInterval(intervalMs)}` : "Auto-refresh paused"}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="outline" size="icon-lg" aria-label={action} aria-pressed={!enabled} onClick={toggle}>
            <Icon name={enabled ? "pause" : "play"} className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{action}</TooltipContent>
      </Tooltip>
    </>
  );
}
