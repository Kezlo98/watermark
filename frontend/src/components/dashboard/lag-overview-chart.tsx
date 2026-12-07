import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { SectionTitle } from "@/components/shared/section-title";
import { cn, formatNumber } from "@/lib/utils";
import { GetAlertConfig, GetGroupTimeSeries } from "@/lib/wails-client";
import { useSettingsStore } from "@/store/settings";
import { TIME_WINDOWS, type TimeWindow } from "@/components/monitoring/chart-entity-types";
import { formatLag, formatTimestamp } from "@/components/monitoring/chart-axis-helpers";

const MONO = "'Geist Mono', ui-monospace, monospace";
const MAX_GROUPS = 20;
const REFRESH_MS = 30_000;

const chartConfig = { lag: { label: "Total lag", color: "var(--primary)" } } satisfies ChartConfig;

interface LagOverviewChartProps {
  clusterGroupIds: string[];
  className?: string;
}

function globToRegExp(glob: string): RegExp {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else if (c === "[") {
      const end = glob.indexOf("]", i + 2);
      if (end === -1) re += "\\[";
      else {
        const body = glob.slice(i + 1, end);
        re += body.startsWith("^") ? `[^${body.slice(1)}]` : `[${body}]`;
        i = end;
      }
    } else if (c === "\\" && i + 1 < glob.length) re += `\\${glob[++i]}`;
    else re += c.replace(/[.+^${}()|\\\]]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

function matchesAnyGlob(name: string, patterns: string[]): boolean {
  return patterns.some((p) => {
    try {
      return globToRegExp(p).test(name);
    } catch {
      return false;
    }
  });
}

function useTotalLagSeries(clusterGroupIds: string[], window: TimeWindow) {
  const clusterId = useSettingsStore((s) => s.activeClusterId);
  const connected = useSettingsStore((s) => s.connectionStatus) === "connected" && !!clusterId;
  const { data: config, isLoading: configLoading } = useQuery({
    queryKey: [clusterId, "alert-config"],
    queryFn: () => GetAlertConfig(clusterId as string),
    enabled: connected,
  });
  const tracked = config?.trackedGroups ?? [];
  const excluded = config?.excludedGroups ?? [];
  const recording = !!config?.enabled && !!config.recordingEnabled && tracked.length > 0;
  const ids = recording
    ? clusterGroupIds
        .filter((id) => matchesAnyGlob(id, tracked) && !matchesAnyGlob(id, excluded))
        .slice(0, MAX_GROUPS)
    : [];

  const queries = useQueries({
    queries: ids.map((id) => ({
      queryKey: [clusterId, "lag-timeseries", "group", id, window],
      queryFn: () => GetGroupTimeSeries(id, window),
      enabled: connected,
      refetchInterval: REFRESH_MS,
    })),
  });

  const isLoading = configLoading || queries.some((q) => q.isLoading);
  const sums = new Map<string, number>();
  for (const q of queries) {
    for (const point of q.data ?? []) {
      const ts = String(point.timestamp);
      sums.set(ts, (sums.get(ts) ?? 0) + point.lag);
    }
  }
  const data = [...sums.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([timestamp, lag]) => ({ timestamp, lag }));
  return { data, isLoading, recording, trackedCount: ids.length };
}

export function LagOverviewChart({ clusterGroupIds, className }: LagOverviewChartProps) {
  const navigate = useNavigate();
  const [window, setWindow] = useState<TimeWindow>("1d");
  const { data, isLoading, recording, trackedCount } = useTotalLagSeries(clusterGroupIds, window);
  const hasData = data.length > 1;

  return (
    <section className={cn("glass-panel p-6 flex flex-col gap-4 min-w-0", className)}>
      <div className="flex items-center justify-between gap-4">
        <SectionTitle>Lag of tracked groups</SectionTitle>
        <div role="group" aria-label="Time window" className="flex items-center gap-1">
          {TIME_WINDOWS.map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={w === window}
              onClick={() => setWindow(w)}
              className={cn(
                "h-7 px-2 rounded-md font-mono text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                w === window
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      {hasData ? (
        <ChartContainer config={chartConfig} className="h-72 w-full">
          <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="timestamp"
              tickFormatter={(t) => formatTimestamp(String(t), window)}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: MONO }}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={48}
            />
            <YAxis
              width={44}
              tickFormatter={formatLag}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: MONO }}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip
              cursor={{ stroke: "var(--border)" }}
              content={
                <ChartTooltipContent
                  hideIndicator
                  labelFormatter={(value) => new Date(String(value)).toLocaleString()}
                  formatter={(value) => (
                    <span className="font-mono tabular-nums text-foreground">
                      {formatNumber(Number(value))}
                    </span>
                  )}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="lag"
              stroke="var(--color-lag)"
              strokeWidth={1.5}
              fill="var(--color-lag)"
              fillOpacity={0.08}
              dot={false}
              activeDot={{ r: 3 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ChartContainer>
      ) : (
        <div className="h-60 flex flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm text-foreground-secondary">
            {isLoading
              ? "Loading lag history"
              : !recording
                ? "No groups are being tracked"
                : trackedCount === 0
                  ? "No tracked group matches a group on this cluster"
                  : "No lag history in this window yet"}
          </p>
          {!isLoading && (
            <p className="text-xs text-muted-foreground max-w-sm">
              {recording && trackedCount > 0
                ? "Lag is recorded while the app is running and connected. Points appear after the first few snapshots."
                : "Lag is recorded only for tracked groups, with recording enabled in Monitoring."}
            </p>
          )}
          {!isLoading && !(recording && trackedCount > 0) && (
            <button
              type="button"
              onClick={() => navigate({ to: "/monitoring" })}
              className="text-xs text-foreground-secondary hover:text-foreground transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Set up tracking
            </button>
          )}
        </div>
      )}
    </section>
  );
}
