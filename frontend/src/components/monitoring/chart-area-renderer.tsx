/**
 * Area chart renderer for multi-entity lag display.
 * Flat low-opacity fill per entity, no stackId (overlapping for direct comparison).
 */

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { entityDataKey } from "./chart-data-merger";
import type { ChartEntity } from "./chart-entity-types";
import { CHART_COLORS, type TimeWindow } from "./chart-entity-types";
import { AXIS_TICK, generateTicks, formatTimestamp, formatLag } from "./chart-axis-helpers";

interface VisibleEntity extends ChartEntity {
  originalIndex: number;
}

interface ChartAreaRendererProps {
  data: Record<string, unknown>[];
  entities: VisibleEntity[];
  allEntities: ChartEntity[];
  timeWindow: TimeWindow;
}

function buildChartConfig(allEntities: ChartEntity[]): ChartConfig {
  const config: ChartConfig = {};
  allEntities.forEach((entity, i) => {
    config[entityDataKey(i)] = {
      label: entity.name,
      color: CHART_COLORS[entity.colorIndex],
    };
  });
  return config;
}

export function ChartAreaRenderer({
  data,
  entities,
  allEntities,
  timeWindow,
}: ChartAreaRendererProps) {
  const chartConfig = buildChartConfig(allEntities);
  const ticks = useMemo(() => generateTicks(data, timeWindow), [data, timeWindow]);

  return (
    <ChartContainer config={chartConfig} className="h-[400px] w-full">
      <AreaChart accessibilityLayer data={data} margin={{ left: 12, right: 12 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="timestamp"
          ticks={ticks}
          tickFormatter={(t) => formatTimestamp(t, timeWindow)}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
        />
        <YAxis
          tickFormatter={formatLag}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(value) => new Date(value).toLocaleString()}
            />
          }
        />
        {entities.map((entity) => {
          const key = entityDataKey(entity.originalIndex);
          return (
            <Area
              key={key}
              type="monotone"
              dataKey={key}
              fill={`var(--color-${key})`}
              fillOpacity={0.08}
              stroke={`var(--color-${key})`}
              strokeWidth={1.5}
              connectNulls
              activeDot={{ r: 3 }}
              isAnimationActive={false}
              dot={data.length === 1 ? { r: 4, fill: `var(--color-${key})` } : false}
            />
          );
        })}
      </AreaChart>
    </ChartContainer>
  );
}
