import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { globMatch } from "@/lib/glob-match";
import { GetGroupTimeSeries } from "@/lib/wails-client";
import { cn, formatCompact, formatNumber } from "@/lib/utils";
import { useLagAlertsStore } from "@/store/lag-alerts";
import { useSettingsStore } from "@/store/settings";
import type { ConsumerGroup } from "@/types/kafka";
import { OVERVIEW_WINDOWS, type OverviewWindow } from "@/components/dashboard/overview-data";
import { TrackGroupButton } from "./track-group-button";

const MAX_SERIES = 8;
const W = 600;
const H = 190;
const WINDOW_MS: Record<OverviewWindow, number> = { "1h": 3_600_000, "12h": 43_200_000, "1d": 86_400_000, "7d": 604_800_000 };

interface Point { t: number; lag: number }

function formatAgo(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d}d ${h % 24}h ago` : `${d}d ago`;
}

function formatEvery(sec: number): string {
  return sec >= 60 && sec % 60 === 0 ? `${sec / 60}m` : `${sec}s`;
}

interface TrackedLagChartProps {
  groups?: ConsumerGroup[];
  threshold: number;
  onOpenConfig: () => void;
}

export function TrackedLagChart({ groups, threshold, onOpenConfig }: TrackedLagChartProps) {
  const clusterId = useSettingsStore((s) => s.activeClusterId);
  const connected = useSettingsStore((s) => s.connectionStatus === "connected");
  const alertConfig = useLagAlertsStore((s) => s.alertConfig);
  const displayName = useGroupDisplayName();
  const [win, setWin] = useState<OverviewWindow>("1h");
  const label = OVERVIEW_WINDOWS.find((w) => w.id === win)?.label ?? win;

  const recording = alertConfig?.recordingEnabled ?? false;
  const pollSec = alertConfig?.pollIntervalSec ?? 30;

  // Concrete groups matching a tracked pattern and no exclusion, biggest lag first.
  const tracked = useMemo(() => {
    const include = alertConfig?.trackedGroups ?? [];
    const exclude = alertConfig?.excludedGroups ?? [];
    return (groups ?? [])
      .filter((g) => include.some((p) => globMatch(g.groupId, p)) && !exclude.some((p) => globMatch(g.groupId, p)))
      .sort((a, b) => b.totalLag - a.totalLag)
      .slice(0, MAX_SERIES);
  }, [groups, alertConfig]);

  const queries = useQueries({
    queries: tracked.map((g) => ({
      queryKey: [clusterId, "lag-timeseries", "group", g.groupId, win],
      queryFn: () => GetGroupTimeSeries(g.groupId, win),
      enabled: connected && !!clusterId && recording,
    })),
  });
  const loading = queries.some((q) => q.isLoading);
  const dataKey = queries.map((q) => q.dataUpdatedAt).join(",");

  const chart = useMemo(() => {
    const end = Date.now();
    const start = end - WINDOW_MS[win];
    const series = tracked
      .map((g, i) => ({
        group: g,
        points: (queries[i]?.data ?? [])
          .map((p): Point => ({ t: Date.parse(p.timestamp), lag: p.lag }))
          .filter((p) => Number.isFinite(p.t) && p.t >= start)
          .sort((a, b) => a.t - b.t),
      }))
      .filter((s) => s.points.length >= 2);
    if (series.length === 0) return undefined;
    const maxLag = Math.max(...series.flatMap((s) => s.points.map((p) => p.lag)));
    const yMax = Math.max(maxLag * 1.1, 1);
    const x = (t: number) => ((t - start) / (end - start)) * W;
    const y = (lag: number) => H - 4 - (lag / yMax) * (H - 8);
    const lead = series.reduce((best, s) => (s.points.at(-1)!.lag > best.points.at(-1)!.lag ? s : best));
    return {
      end,
      start,
      maxLag,
      lead,
      thresholdY: threshold <= yMax ? y(threshold) : undefined,
      lines: series.map((s) => ({
        id: s.group.groupId,
        lead: s === lead,
        d: s.points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.lag).toFixed(1)}`).join(" "),
      })),
    };
    // dataKey tracks fetch completions; queries itself is a new array every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracked, dataKey, win, threshold]);

  const others = chart ? chart.lines.length - 1 : 0;

  return (
    <section aria-labelledby="tracked-lag" className="glass-panel flex min-w-0 flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h2 id="tracked-lag" className="min-w-[280px] flex-1 text-[15px] font-semibold text-foreground">
          Which group is pulling away? Lag of tracked groups, last {label}
        </h2>
        <div role="group" aria-label="Time range" className="inline-flex gap-0.5 rounded-lg border border-border bg-deep p-[3px]">
          {OVERVIEW_WINDOWS.map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={win === w.id}
              onClick={() => setWin(w.id)}
              className={cn(
                "h-[34px] rounded-md px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                win === w.id ? "bg-raised font-medium text-foreground" : "text-foreground-secondary hover:text-foreground",
              )}
            >
              {w.label}
            </button>
          ))}
        </div>
        <TrackGroupButton groups={groups ?? []} />
      </div>

      {chart ? (
        <>
          <div className="relative h-[220px]">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={`Lag of ${chart.lines.length} tracked groups over the last ${label}; ${displayName(chart.lead.group).title} is highest`}
              className="absolute left-0 top-0 h-[190px] w-[calc(100%-44px)]"
            >
              {chart.thresholdY !== undefined && (
                <line x1="0" x2={W} y1={chart.thresholdY} y2={chart.thresholdY} stroke="var(--lag)" strokeOpacity="0.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              )}
              {/* muted first so the leading line draws on top */}
              {[...chart.lines].sort((a, b) => Number(a.lead) - Number(b.lead)).map((l) => (
                <path
                  key={l.id}
                  d={l.d}
                  fill="none"
                  stroke={l.lead ? "var(--lag)" : "var(--muted-foreground)"}
                  strokeOpacity={l.lead ? 1 : 0.6}
                  strokeWidth={l.lead ? 2.4 : 1.6}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            <span className="absolute left-0 top-0 font-mono text-[11px] tabular-nums text-foreground-secondary">
              max {formatCompact(chart.maxLag)}
            </span>
            {chart.thresholdY !== undefined && (
              <span className="absolute right-0 font-mono text-[11px] text-lag" style={{ top: `${chart.thresholdY - 8}px` }}>alert</span>
            )}
            <div className="absolute bottom-0 left-0 right-11 flex justify-between font-mono text-[11px] text-foreground-secondary">
              <span>{formatAgo(chart.end - chart.start)}</span>
              <span>{formatAgo((chart.end - chart.start) / 2)}</span>
              <span>now</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[13px] text-foreground-secondary">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="h-[3px] w-3.5 bg-lag" />
              <span className="text-foreground">{displayName(chart.lead.group).title}</span>
            </span>
            {others > 0 && (
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="h-[3px] w-3.5 bg-muted-foreground/60" />
                {formatNumber(others)} other tracked {others === 1 ? "group" : "groups"}
              </span>
            )}
            <span>Recording every {formatEvery(pollSec)} for tracked groups only.</span>
          </div>
        </>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
          {!connected || !alertConfig ? (
            <p className="text-sm text-foreground-secondary">Connect to a cluster to see lag history.</p>
          ) : !recording ? (
            <>
              <p className="max-w-md text-sm text-foreground-secondary">
                Lag recording is off. Turn on <span className="font-medium text-foreground">Enable monitoring</span> and{" "}
                <span className="font-medium text-foreground">Record lag for charts</span> to capture lag history for tracked groups.
              </p>
              <Button type="button" variant="outline" onClick={onOpenConfig}>
                <Icon name="settings" className="size-4" aria-hidden />
                Configure monitoring
              </Button>
            </>
          ) : tracked.length === 0 ? (
            <p className="max-w-md text-sm text-foreground-secondary">
              No groups are tracked yet. Use <span className="font-medium text-foreground">Track a group</span> to start
              recording its lag every {formatEvery(pollSec)}; the history appears here after two samples.
            </p>
          ) : loading ? (
            <p className="text-sm text-foreground-secondary">Loading lag history.</p>
          ) : (
            <p className="max-w-md text-sm text-foreground-secondary">
              Not enough history for the last {label} yet. Tracked groups are recorded every {formatEvery(pollSec)}, so a
              trend appears after two samples.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
