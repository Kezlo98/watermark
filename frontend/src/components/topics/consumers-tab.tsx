import { useMemo, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Link } from "@tanstack/react-router";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { ClearLagDialog, type ClearLagTarget } from "@/components/consumers/clear-lag-dialog";
import type { RowContextMenuItem } from "@/components/shared/row-context-menu";
import { copyToClipboard } from "@/lib/utils";
import type { ConsumerGroup, ConsumerGroupState } from "@/types/kafka";
import { STATE_VARIANT } from "@/components/consumers/state-variant";
import { LagFigure } from "@/components/consumers/lag-figure";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { useReadOnly } from "@/hooks/use-read-only";
import { GetTopicConsumers } from "@/lib/wails-client";

interface ConsumersTabProps {
  topicName: string;
}

export function ConsumersTab({ topicName }: ConsumersTabProps) {
  const { data: consumers = [] } = useKafkaQuery(
    ["topic-consumers", topicName],
    () => GetTopicConsumers(topicName),
  );
  const isReadOnly = useReadOnly();
  const display = useGroupDisplayName();
  const [clearTarget, setClearTarget] = useState<ClearLagTarget | null>(null);

  const columns = useMemo<ColumnDef<ConsumerGroup, unknown>[]>(
    () => [
      {
        accessorKey: "groupId",
        header: "Group",
        meta: { grow: true },
        cell: ({ row }) => {
          const g = row.original;
          // A group listed under this topic reads it, so it is a safe fallback when the DTO has no topics.
          const { title, subtitle } = display({ groupId: g.groupId, topics: g.topics?.length ? g.topics : [topicName] });
          return (
            <div className="min-w-0 font-sans">
              <Link
                to="/consumers/$groupId"
                params={{ groupId: g.groupId }}
                title={g.groupId}
                className="block truncate text-sm font-semibold text-foreground hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                {title}
              </Link>
              {subtitle && g.groupId !== title && (
                <p className="truncate font-mono text-xs text-muted-foreground">{g.groupId}</p>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "state",
        header: "State",
        cell: ({ row }) => (
          <StatusBadge
            status={STATE_VARIANT[row.original.state as ConsumerGroupState] ?? "empty"}
            label={row.original.state}
          />
        ),
      },
      { accessorKey: "members", header: "Members", meta: { align: "right" } },
      {
        accessorKey: "totalLag",
        header: "Total lag",
        meta: { align: "right" },
        cell: ({ row }) => <LagFigure lag={row.original.totalLag} />,
      },
    ],
    [display, topicName],
  );

  const getRowContextMenu = (group: ConsumerGroup): RowContextMenuItem[] => {
    const items: RowContextMenuItem[] = [
      {
        label: "Copy group ID",
        icon: "copy",
        onSelect: () => copyToClipboard(group.groupId, "Group ID"),
      },
    ];
    if (!isReadOnly) {
      items.push({
        label: "Clear consumer lag on topic",
        icon: "chevrons-right",
        disabled: group.totalLag <= 0,
        separatorBefore: true,
        onSelect: () =>
          setClearTarget({
            type: "groupTopic",
            groupId: group.groupId,
            topicName,
            groupState: group.state,
            totalLag: group.totalLag,
          }),
      });
    }
    return items;
  };

  return (
    <>
      <DataTable
        data={consumers}
        columns={columns}
        getRowContextMenu={getRowContextMenu}
      />
      <ClearLagDialog
        target={clearTarget}
        onClose={() => setClearTarget(null)}
      />
    </>
  );
}
