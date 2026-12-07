import { useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatNumber } from "@/lib/utils";
import { AXIS_TICK, formatLag, formatTimestamp } from "@/components/monitoring/chart-axis-helpers";
import { OVERVIEW_WINDOWS, useActiveTotalSeries, type OverviewWindow } from "./overview-data";

const chartConfig = { lag: { label: "Active lag", color: "var(--data)" } } satisfies ChartConfig;

interface LagTrendCardProps {
  /** Live active total, shown until the recorder has its first point. */
  liveTotal: number | undefined;
  overThreshold: number | undefined;
  activeCount: number | undefined;
  pollIntervalSec: number | undefined;
  className?: string;
}

function formatInterval(sec: number): string {
  if (sec % 60 === 0 && sec >= 60) return `${sec / 60}m`;
  return `${sec}s`;
}

export function LagTrendCard({ liveTotal, overThreshold, activeCount, pollIntervalSec, className }: LagTrendCardProps) {
  const [window, setWindow] = useState<OverviewWindow>("1d");
  const { data: series = [], isLoading } = useActiveTotalSeries(window);
  const label = OVERVIEW_WINDOWS.find((w) => w.id === window)?.label ?? window;
  const total = series.length > 0 ? series[series.length - 1].lag : liveTotal;

  return (
    <section className={cn("glass-panel p-6 flex flex-col gap-4 min-w-0", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-sm text-foreground-secondary">
            Is lag growing? Active consumer lag, last {label}
          </h2>
          {total === undefined ? (
            <Skeleton className="mt-2 h-12 w-40" />
          ) : (
            <p className="mt-1 text-5xl font-medium leading-none tracking-tight tabular-nums text-foreground">
              {formatNumber(total)}
            </p>
          )}
        </div>
        {overThreshold !== undefined && activeCount !== undefined && (
          <div className="pt-1">
            <p className="text-sm text-foreground-secondary">Over alert threshold</p>
            <p className="mt-1 tabular-nums text-foreground-secondary">
              <span className={cn("text-xl font-medium", overThreshold > 0 ? "text-lag" : "text-foreground")}>
                {formatNumber(overThreshold)} {overThreshold === 1 ? "group" : "groups"}
              </span>{" "}
              <span className="text-sm">of {formatNumber(activeCount)} active</span>
            </p>
          </div>
        )}
      </div>

      <div role="group" aria-label="Time window" className="flex w-fit items-center gap-1 rounded-lg border border-border bg-deep p-1">
        {OVERVIEW_WINDOWS.map((w) => (
          <button
            key={w.id}
            type="button"
            aria-pressed={w.id === window}
            onClick={() => setWindow(w.id)}
            className={cn(
              "h-7 px-3 rounded-md text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              w.id === window ? "bg-raised font-semibold text-foreground" : "text-foreground-secondary hover:text-foreground",
            )}
          >
            {w.label}
          </button>
        ))}
      </div>

      {series.length > 1 ? (
        <ChartContainer config={chartConfig} className="h-60 w-full">
          <AreaChart accessibilityLayer data={series} margin={{ left: 0, right: 28, top: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="timestamp"
              tickFormatter={(t) => formatTimestamp(String(t), window)}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={48}
            />
            <YAxis width={44} tickFormatter={formatLag} tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <ChartTooltip
              cursor={{ stroke: "var(--border)" }}
              content={
                <ChartTooltipContent
                  hideIndicator
                  labelFormatter={(value) => new Date(String(value)).toLocaleString()}
                  formatter={(value) => (
                    <span className="font-mono tabular-nums text-foreground">{formatNumber(Number(value))}</span>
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
              fillOpacity={0.12}
              dot={false}
              activeDot={{ r: 3 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ChartContainer>
      ) : (
        <div className="h-60 flex items-center justify-center rounded-lg border border-dashed border-border text-center">
          {isLoading ? (
            <Skeleton className="h-full w-full" />
          ) : (
            <p className="text-sm text-foreground-secondary">
              {pollIntervalSec
                ? `Collecting history, recording every ${formatInterval(pollIntervalSec)}…`
                : "Collecting history…"}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
