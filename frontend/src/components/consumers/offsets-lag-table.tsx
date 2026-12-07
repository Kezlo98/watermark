import { useState, useMemo, Fragment } from "react";
import { Icon } from "@/components/ui/icon";
import { CopyableText } from "@/components/shared/copyable-text";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionTitle } from "@/components/shared/section-title";
import { WatermarkGauge } from "@/components/shared/watermark-gauge";
import { useDensity } from "@/hooks/use-density";
import { RowContextMenu, type RowContextMenuItem } from "@/components/shared/row-context-menu";
import { useReadOnly } from "@/hooks/use-read-only";
import { cn, copyToClipboard, formatNumber } from "@/lib/utils";
import type { ConsumerGroupOffset, ConsumerGroupState } from "@/types/kafka";
import { ClearLagDialog, type ClearLagTarget } from "./clear-lag-dialog";
import { LagFigure } from "./lag-figure";

interface TopicGroup {
  topic: string;
  partitions: ConsumerGroupOffset[];
  totalLag: number;
}

interface OffsetsLagTableProps {
  groupId: string;
  groupState?: ConsumerGroupState | string;
  offsets: ConsumerGroupOffset[];
}

export function OffsetsLagTable({ groupId, groupState, offsets }: OffsetsLagTableProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [clearTarget, setClearTarget] = useState<ClearLagTarget | null>(null);
  const isReadOnly = useReadOnly();
  const { rowHeight, cellPadding } = useDensity();

  // Group offsets by topic, sorted by topic name
  const groups = useMemo<TopicGroup[]>(() => {
    const map = new Map<string, ConsumerGroupOffset[]>();
    for (const o of offsets) {
      const list = map.get(o.topic) ?? [];
      list.push(o);
      map.set(o.topic, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([topic, partitions]) => ({
        topic,
        partitions: partitions.sort((a, b) => a.partition - b.partition),
        totalLag: partitions.reduce((sum, p) => sum + p.lag, 0),
      }));
  }, [offsets]);

  const toggle = (topic: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(topic) ? next.delete(topic) : next.add(topic);
      return next;
    });

  return (
    <div>
      <SectionTitle className="mb-3">Offsets and lag</SectionTitle>
      <div className="glass-panel overflow-hidden">
        <div className="overflow-auto max-h-[calc(100vh-320px)]">
          <table className="w-full">
            <thead className="sticky top-0 z-10 bg-card">
              <tr>
                <th className={cn("px-4 text-left text-xs font-medium text-muted-foreground", cellPadding)}>
                  Topic
                </th>
                <th className={cn("px-4 text-right text-xs font-medium text-muted-foreground tabular-nums", cellPadding)}>
                  Partitions
                </th>
                <th className={cn("px-4 text-right text-xs font-medium text-muted-foreground tabular-nums", cellPadding)}>
                  Total lag
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {groups.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-0">
                    <EmptyState
                      icon="check-circle"
                      title="No offset or lag data"
                      description="This consumer group has no active topic subscriptions or committed offsets."
                    />
                  </td>
                </tr>
              ) : (
                groups.map((g) => {
                  const isOpen = expanded.has(g.topic);
                  const topicContextItems: RowContextMenuItem[] = [
                    {
                      label: "Copy topic name",
                      icon: "copy",
                      onSelect: () => copyToClipboard(g.topic, "Topic name"),
                    },
                  ];
                  if (!isReadOnly) {
                    topicContextItems.push({
                      label: "Clear consumer lag on topic",
                      icon: "chevrons-right",
                      disabled: g.totalLag <= 0,
                      separatorBefore: true,
                      onSelect: () =>
                        setClearTarget({
                          type: "groupTopic",
                          groupId,
                          topicName: g.topic,
                          groupState,
                          totalLag: g.totalLag,
                          partitionCount: g.partitions.length,
                        }),
                    });
                  }

                  return (
                    <Fragment key={g.topic}>
                      {/* Topic summary row */}
                      <RowContextMenu items={topicContextItems}>
                        <tr
                          className="cursor-pointer hover:bg-secondary transition-colors"
                          style={{ height: rowHeight }}
                          onClick={() => toggle(g.topic)}
                        >
                          <td className={cn("px-4 text-sm font-mono text-foreground", cellPadding)}>
                            <div className="flex items-center gap-2 min-w-0">
                              <Icon
                                name="chevron-right"
                                tone="muted"
                                className={cn(
                                  "size-4 transition-transform shrink-0",
                                  isOpen && "rotate-90"
                                )}
                              />
                              <CopyableText
                                value={g.topic}
                                textClassName="text-foreground"
                                copyLabel="Copy topic name"
                              />
                            </div>
                          </td>
                          <td className={cn("px-4 text-sm font-mono tabular-nums text-foreground text-right", cellPadding)}>
                            {g.partitions.length}
                          </td>
                          <td className={cn("px-4 text-sm font-mono tabular-nums text-right", cellPadding)}>
                            <LagFigure lag={g.totalLag} />
                          </td>
                        </tr>
                      </RowContextMenu>

                      {/* Expanded partition detail rows */}
                      {isOpen && (
                        <tr key={`${g.topic}-detail`}>
                          <td colSpan={3} className="p-0">
                            <table className="w-full bg-secondary">
                              <thead>
                                <tr className="border-b border-border">
                                  <th className="px-6 py-2 text-right text-xs font-medium text-muted-foreground tabular-nums">Partition</th>
                                  <th className="px-6 py-2 text-left text-xs font-medium text-muted-foreground">Host</th>
                                  <th className="px-6 py-2 text-right text-xs font-medium text-muted-foreground tabular-nums">Current offset</th>
                                  <th className="px-6 py-2 text-right text-xs font-medium text-muted-foreground tabular-nums">End offset</th>
                                  <th className="px-6 py-2 text-left text-xs font-medium text-muted-foreground w-48">Committed vs end</th>
                                  <th className="px-6 py-2 text-right text-xs font-medium text-muted-foreground tabular-nums">Lag</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {g.partitions.map((p) => {
                                  const partContextItems: RowContextMenuItem[] = isReadOnly
                                    ? []
                                    : [
                                        {
                                          label: `Clear consumer lag on partition ${p.partition}`,
                                          icon: "chevrons-right",
                                          disabled: p.lag <= 0,
                                          onSelect: () =>
                                            setClearTarget({
                                              type: "groupPartition",
                                              groupId,
                                              topicName: g.topic,
                                              partition: p.partition,
                                              groupState,
                                              lag: p.lag,
                                              currentOffset: p.currentOffset,
                                              endOffset: p.endOffset,
                                            }),
                                        },
                                      ];

                                  const partRow = (
                                    <tr key={p.partition} className="h-10 hover:bg-accent/40 transition-colors">
                                      <td className="px-6 text-xs font-mono tabular-nums text-muted-foreground text-right">
                                        {p.partition}
                                      </td>
                                      <td className="px-6 text-xs font-mono text-muted-foreground">
                                        {p.host || "—"}
                                      </td>
                                      <td className="px-6 text-xs font-mono tabular-nums text-foreground text-right">
                                        {formatNumber(p.currentOffset)}
                                      </td>
                                      <td className="px-6 text-xs font-mono tabular-nums text-foreground text-right">
                                        {formatNumber(p.endOffset)}
                                      </td>
                                      <td className="px-6 w-48">
                                        <WatermarkGauge
                                          size="sm"
                                          currentOffset={p.currentOffset}
                                          endOffset={p.endOffset}
                                          lag={p.lag}
                                        />
                                      </td>
                                      <td className="px-6 text-xs font-mono tabular-nums text-right">
                                        <LagFigure lag={p.lag} />
                                      </td>
                                    </tr>
                                  );

                                  return partContextItems.length > 0 ? (
                                    <RowContextMenu key={p.partition} items={partContextItems}>
                                      {partRow}
                                    </RowContextMenu>
                                  ) : (
                                    partRow
                                  );
                                })}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      <ClearLagDialog
        target={clearTarget}
        onClose={() => setClearTarget(null)}
      />
    </div>
  );
}
