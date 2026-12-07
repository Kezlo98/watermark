import { useState } from "react";
import { CopyableText } from "@/components/shared/copyable-text";
import { RowContextMenu, type RowContextMenuItem } from "@/components/shared/row-context-menu";
import { WaterLevelBar } from "@/components/shared/water-level-bar";
import { cn, formatNumber } from "@/lib/utils";
import type { ConsumerGroupOffset } from "@/types/kafka";
import type { ClearLagTarget } from "./clear-lag-dialog";
import { lagDistributionNote, partitionPct } from "./group-offsets";
import { lagToneClass } from "./lag-tone";

const PREVIEW_ROWS = 7;
const TH = "px-5 py-3 text-xs font-medium text-muted-foreground";
const NUM = "px-5 text-right font-mono text-sm tabular-nums";

interface TopicPartitionsSectionProps {
  groupId: string;
  groupState: string;
  topic: string;
  /** Sorted by partition. */
  partitions: ConsumerGroupOffset[];
  /** Undefined in read-only mode: no clear-lag actions are offered. */
  onClear?: (target: ClearLagTarget) => void;
}

export function TopicPartitionsSection({ groupId, groupState, topic, partitions, onClear }: TopicPartitionsSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const note = lagDistributionNote(partitions);
  const topicLag = partitions.reduce((s, p) => s + p.lag, 0);
  const head = partitions.slice(0, PREVIEW_ROWS);
  const rest = partitions.slice(PREVIEW_ROWS);
  const shown = expanded ? partitions : head;
  const restLag = rest.reduce((s, p) => s + p.lag, 0);
  const restRange =
    rest.length === 1 ? `${rest[0].partition}` : `${rest[0]?.partition} to ${rest[rest.length - 1]?.partition}`;
  const heading = `${partitions.length} ${partitions.length === 1 ? "partition" : "partitions"}`;

  const menuFor = (p: ConsumerGroupOffset): RowContextMenuItem[] =>
    onClear
      ? [
          {
            label: `Clear consumer lag on partition ${p.partition}`,
            icon: "chevrons-right",
            disabled: p.lag <= 0,
            onSelect: () =>
              onClear({
                type: "groupPartition",
                groupId,
                topicName: topic,
                partition: p.partition,
                groupState,
                lag: p.lag,
                currentOffset: p.currentOffset,
                endOffset: p.endOffset,
              }),
          },
          {
            label: "Clear consumer lag on topic",
            icon: "chevrons-right",
            disabled: topicLag <= 0,
            onSelect: () =>
              onClear({
                type: "groupTopic",
                groupId,
                topicName: topic,
                groupState,
                totalLag: topicLag,
                partitionCount: partitions.length,
              }),
          },
        ]
      : [];

  return (
    <section aria-label={`${topic}, ${heading}`} className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="min-w-0 text-lg font-semibold text-foreground">
          <CopyableText value={topic} mono textClassName="text-foreground" copyLabel="Copy topic name">
            {`${topic}, ${heading}`}
          </CopyableText>
        </h2>
        {note && <p className="text-sm text-foreground-secondary">{note}</p>}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full table-fixed">
          <caption className="sr-only">{`Partition offsets for ${topic}`}</caption>
          <thead>
            <tr>
              <th scope="col" className={cn(TH, "w-24 text-left")}>Partition</th>
              <th scope="col" className={cn(TH, "w-32 text-right")}>Committed</th>
              <th scope="col" className={cn(TH, "w-36 text-right")}>High watermark</th>
              <th scope="col" className={cn(TH, "text-left")}>Water level</th>
              <th scope="col" className={cn(TH, "w-20 text-right")}>Consumed</th>
              <th scope="col" className={cn(TH, "w-28 text-right")}>Lag</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <RowContextMenu key={p.partition} items={menuFor(p)}>
                <tr className="h-11 border-t border-border transition-colors hover:bg-raised/60">
                  <th scope="row" className="px-5 text-left font-mono text-sm font-normal tabular-nums text-foreground-secondary">
                    {p.partition}
                  </th>
                  <td className={cn(NUM, "text-foreground")}>{formatNumber(p.currentOffset)}</td>
                  <td className={cn(NUM, "text-foreground-secondary")}>{formatNumber(p.endOffset)}</td>
                  <td className="px-5">
                    <WaterLevelBar committed={p.currentOffset} highWatermark={p.endOffset} />
                  </td>
                  <td className={cn(NUM, "text-muted-foreground")}>{partitionPct(p.currentOffset, p.endOffset).toFixed(1)}%</td>
                  <td className={cn(NUM, "font-medium", lagToneClass(p.lag))}>{formatNumber(p.lag)}</td>
                </tr>
              </RowContextMenu>
            ))}
            {rest.length > 0 && (
              <tr className="h-11 border-t border-border">
                <td className="px-5 font-mono text-sm tabular-nums text-muted-foreground">{restRange}</td>
                <td colSpan={3} className="px-5">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((v) => !v)}
                    className="rounded-sm text-sm font-medium text-data outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {expanded
                      ? `Hide ${rest.length} ${rest.length === 1 ? "partition" : "partitions"}`
                      : `Show ${rest.length} more ${rest.length === 1 ? "partition" : "partitions"}`}
                  </button>
                </td>
                <td />
                <td className={cn(NUM, "font-medium", lagToneClass(restLag))}>{formatNumber(restLag)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
