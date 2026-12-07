import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useLagAlertsStore } from "@/store/lag-alerts";
import { useSettingsStore } from "@/store/settings";
import { cn } from "@/lib/utils";

type FilterMode = "all" | "unread";

/** Returns a human-readable relative time string. */
function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/** Alert history tab — full alert event list with grouping and filtering. */
export function AlertHistoryTab() {
  const navigate = useNavigate();
  const { alerts, markAllRead, clearAll } = useLagAlertsStore();
  const { activeClusterId } = useSettingsStore();
  const [filter, setFilter] = useState<FilterMode>("all");

  const filtered = alerts.filter((a) => {
    if (filter === "unread") return !a.read;
    return true;
  });

  // Group by rulePattern
  const grouped = filtered.reduce<Record<string, typeof filtered>>((acc, a) => {
    const key = a.rulePattern || a.matchedRule || "Unknown rule";
    if (!acc[key]) acc[key] = [];
    acc[key].push(a);
    return acc;
  }, {});

  const handleGroupClick = (groupId: string) => {
    navigate({ to: "/consumers/$groupId", params: { groupId } });
  };

  return (
    <div className="space-y-4">
      {/* Header with filter + actions */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {(["all", "unread"] as FilterMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setFilter(mode)}
              className={cn(
                "h-7 px-3 text-xs rounded-md transition-colors capitalize",
                filter === mode
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {mode}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {alerts.length > 0 && activeClusterId && (
            <>
              <Button
                variant="link"
                size="sm"
                onClick={() => markAllRead(activeClusterId)}
                className="h-auto p-0 text-xs text-muted-foreground"
              >
                Mark all read
              </Button>
              <Button
                variant="link"
                size="sm"
                onClick={() => clearAll(activeClusterId)}
                className="h-auto p-0 text-xs text-semantic-red hover:text-semantic-red/80"
              >
                Clear all
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Alert list */}
      {filtered.length === 0 ? (
        <EmptyState
          compact
          icon="bell"
          title={filter === "all" ? "No alerts yet" : "No unread alerts"}
          description={
            filter === "all"
              ? "Nothing has breached a rule yet. Configure rules in monitoring configuration to start alerting."
              : "Every alert has been read."
          }
        />
      ) : (
        <div className="glass-panel overflow-hidden">
          {Object.entries(grouped).map(([pattern, groupAlerts]) => (
            <div key={pattern} className="border-b border-border last:border-0">
              <div className="px-4 h-8 flex items-center text-xs text-muted-foreground font-medium bg-secondary">
                Rule {pattern}
              </div>
              {groupAlerts.map((alert) => (
                <button
                  key={alert.id}
                  onClick={() => handleGroupClick(alert.groupId)}
                  className="w-full flex items-start gap-3 px-4 py-2.5 hover:bg-secondary transition-colors text-left"
                >
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      alert.resolved
                        ? "bg-status-healthy"
                        : alert.level === "critical"
                          ? "bg-status-dead"
                          : "bg-status-rebalancing",
                    )}
                    aria-hidden
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "text-sm font-medium truncate",
                          !alert.read && !alert.resolved ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {alert.groupId}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                        {relativeTime(alert.timestamp)}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Lag <span className="font-mono tabular-nums">{alert.lag.toLocaleString()}</span> of threshold{" "}
                      <span className="font-mono tabular-nums">{alert.threshold.toLocaleString()}</span>
                      {alert.resolved && alert.resolvedAt && (
                        <span className="ml-2 text-status-healthy-foreground dark:text-status-healthy">
                          · Resolved {relativeTime(alert.resolvedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
