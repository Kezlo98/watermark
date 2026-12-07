import { useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Link } from "@tanstack/react-router";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { ClearLagDialog, type ClearLagTarget } from "@/components/consumers/clear-lag-dialog";
import type { RowContextMenuItem } from "@/components/shared/row-context-menu";
import { cn, copyToClipboard, formatNumber } from "@/lib/utils";
import type { ConsumerGroup, ConsumerGroupState } from "@/types/kafka";
import { STATE_VARIANT } from "@/components/consumers/state-variant";
import { lagLevel } from "@/lib/lag";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { useReadOnly } from "@/hooks/use-read-only";
import { GetTopicConsumers } from "@/lib/wails-client";

const LAG_TEXT = {
  ok: "",
  warn: "text-status-rebalancing-foreground dark:text-status-rebalancing",
  critical: "text-semantic-red",
} as const;

const columns: ColumnDef<ConsumerGroup, unknown>[] = [
  {
    accessorKey: "groupId",
    header: "Group ID",
    cell: ({ row }) => (
      <Link
        to="/consumers/$groupId"
        params={{ groupId: row.original.groupId }}
        className="text-foreground font-medium hover:underline transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        {row.original.groupId}
      </Link>
    ),
  },
  {
    accessorKey: "state",
    header: "State",
    cell: ({ row }) => (
      <StatusBadge
        status={STATE_VARIANT[row.original.state as ConsumerGroupState]}
        label={row.original.state}
      />
    ),
  },
  { accessorKey: "members", header: "Members", meta: { align: "right" } },
  {
    accessorKey: "totalLag",
    header: "Total lag",
    meta: { align: "right" },
    cell: ({ row }) => (
      <span className={cn("font-mono", LAG_TEXT[lagLevel(row.original.totalLag)])}>
        {formatNumber(row.original.totalLag)}
      </span>
    ),
  },
];

interface ConsumersTabProps {
  topicName: string;
}

export function ConsumersTab({ topicName }: ConsumersTabProps) {
  const { data: consumers = [] } = useKafkaQuery(
    ["topic-consumers", topicName],
    () => GetTopicConsumers(topicName),
  );
  const isReadOnly = useReadOnly();
  const [clearTarget, setClearTarget] = useState<ClearLagTarget | null>(null);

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
