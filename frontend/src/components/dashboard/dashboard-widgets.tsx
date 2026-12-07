import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { CopyableText } from "@/components/shared/copyable-text";
import { EmptyState } from "@/components/shared/empty-state";
import { RowContextMenu, type RowContextMenuItem } from "@/components/shared/row-context-menu";
import { ClearLagDialog, type ClearLagTarget } from "@/components/consumers/clear-lag-dialog";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { SectionTitle } from "@/components/shared/section-title";
import { LagOverviewChart } from "@/components/dashboard/lag-overview-chart";
import { lagLevel } from "@/lib/lag";
import { cn, copyToClipboard, formatBytes, formatNumber } from "@/lib/utils";
import type { Broker, ConsumerGroup } from "@/types/kafka";
import { useKafkaQuery, clusterQueryKey } from "@/hooks/use-kafka-query";
import { useReadOnly } from "@/hooks/use-read-only";
import { useSettingsStore } from "@/store/settings";
import { GetDashboardData, GetTopics, GetConsumerGroups } from "@/lib/wails-client";

// One backend call serves both health and brokers, avoiding duplicate Metadata + LogDirs round-trips.
function useDashboardData() {
  return useKafkaQuery(
    ["dashboard"],
    GetDashboardData,
    { staleTime: 30_000, refetchInterval: 30_000 },
  );
}

// Invalidates only this widget's query; the page-level RefreshButton owns the Cmd+R binding.
function WidgetRefreshButton({ queryKey, label }: { queryKey: string[]; label: string }) {
  const queryClient = useQueryClient();
  const activeClusterId = useSettingsStore((s) => s.activeClusterId);
  const [spinning, setSpinning] = useState(false);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          onClick={() => {
            setSpinning(true);
            queryClient
              .invalidateQueries({ queryKey: clusterQueryKey(activeClusterId, queryKey) })
              .finally(() => setTimeout(() => setSpinning(false), 600));
          }}
        >
          <Icon name="refresh" className={cn("size-3.5", spinning && "animate-spin")} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

const LAG_TEXT = {
  ok: "text-foreground",
  warn: "text-status-rebalancing",
  critical: "text-semantic-red",
} as const;

function useConsumerGroups() {
  return useKafkaQuery(["consumer-groups"], GetConsumerGroups, { staleTime: 30_000 });
}

function isStale(g: ConsumerGroup) {
  return g.state === "Empty" || g.state === "Dead";
}

function Stat({ label, value, valueClassName }: { label: string; value: string; valueClassName?: string }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-sm text-foreground-secondary">{label}</span>
      <span className={cn("text-2xl leading-8 font-medium tabular-nums text-foreground", valueClassName)}>
        {value}
      </span>
    </div>
  );
}

export function DashboardStats() {
  const { data } = useDashboardData();
  const health = data?.health;
  // Same ["topics"] query as the Topics page, user topics only, so both pages show one number.
  const { data: topics } = useKafkaQuery(["topics"], GetTopics, { staleTime: 30_000 });
  const { data: groups } = useConsumerGroups();
  const userTopicCount = topics ? topics.filter((t) => !t.isInternal).length : health?.topicCount;
  const activeLag = groups
    ? groups.filter((g) => !isStale(g)).reduce((sum, g) => sum + g.totalLag, 0)
    : undefined;
  const degraded = !!health && health.status !== "healthy";

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-4 px-1">
      <Stat
        label={degraded ? `Brokers online · ${health.status}` : "Brokers online"}
        value={health ? `${health.brokersOnline}/${health.brokersTotal}` : "—"}
        valueClassName={degraded ? "text-semantic-red" : undefined}
      />
      <Stat label="Topics" value={userTopicCount?.toString() ?? "—"} />
      <Stat label="Total size" value={health ? formatBytes(health.totalSize) : "—"} />
      <Stat
        label="Active consumer lag"
        value={activeLag === undefined ? "—" : formatNumber(activeLag)}
        valueClassName={activeLag === undefined ? undefined : LAG_TEXT[lagLevel(activeLag)]}
      />
    </div>
  );
}

const brokerColumns: ColumnDef<Broker, unknown>[] = [
  {
    accessorKey: "id",
    header: "ID",
    cell: ({ row }) => (
      <span className="inline-flex items-center gap-2 font-mono">
        {row.original.id}
        {row.original.isController && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-xs text-muted-foreground cursor-help">controller</span>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              Coordinates metadata and partition leadership
            </TooltipContent>
          </Tooltip>
        )}
      </span>
    ),
  },
  {
    accessorKey: "host",
    header: "Host / IP",
    cell: ({ row }) => (
      <CopyableText
        value={row.original.host}
        textClassName="max-w-[300px] text-foreground"
        copyLabel="Copy broker host"
      />
    ),
  },
  {
    accessorKey: "port",
    header: "Port",
    meta: { align: "right" },
    cell: ({ row }) => <span className="font-mono text-muted-foreground tabular-nums">{row.original.port}</span>,
  },
  {
    accessorKey: "partitions",
    header: "Partitions",
    meta: { align: "right" },
    cell: ({ row }) => <span className="font-mono tabular-nums">{formatNumber(row.original.partitions)}</span>,
  },
  {
    accessorKey: "size",
    header: "Size",
    meta: { align: "right" },
    cell: ({ row }) => <span className="font-mono tabular-nums">{formatBytes(row.original.size)}</span>,
  },
];

export function BrokerTable({ className }: { className?: string }) {
  const { data } = useDashboardData();
  return (
    <div className={cn("min-w-0", className)}>
      <SectionTitle className="mb-3">Brokers</SectionTitle>
      <DataTable data={data?.brokers ?? []} columns={brokerColumns} />
    </div>
  );
}

function LagGroupRow({
  g,
  isReadOnly,
  onClear,
  onNavigate,
}: {
  g: ConsumerGroup;
  isReadOnly: boolean;
  onClear: (t: ClearLagTarget) => void;
  onNavigate: (groupId: string) => void;
}) {
  const lagColor = isStale(g) ? "text-muted-foreground" : LAG_TEXT[lagLevel(g.totalLag)];
  const contextItems: RowContextMenuItem[] = [
    {
      label: "Copy group ID",
      icon: "copy",
      onSelect: () => copyToClipboard(g.groupId, "Group ID"),
    },
  ];
  if (!isReadOnly) {
    contextItems.push({
      label: "Clear consumer lag",
      icon: "chevrons-right",
      disabled: g.totalLag <= 0,
      separatorBefore: true,
      onSelect: () =>
        onClear({
          type: "group",
          groupId: g.groupId,
          groupState: g.state,
          totalLag: g.totalLag,
        }),
    });
  }
  return (
    <RowContextMenu items={contextItems}>
      <div
        onClick={() => onNavigate(g.groupId)}
        className="flex items-center justify-between gap-3 h-9 px-2 -mx-2 rounded-md cursor-pointer hover:bg-secondary transition-colors"
      >
        <CopyableText value={g.groupId} textClassName="text-foreground text-xs" copyLabel="Copy group ID" />
        <div className="flex items-center gap-3 shrink-0 text-xs font-mono">
          {g.state !== "Stable" && !isStale(g) && <span className="text-muted-foreground">{g.state}</span>}
          <span className={cn("w-20 text-right tabular-nums", lagColor)}>{formatNumber(g.totalLag)}</span>
        </div>
      </div>
    </RowContextMenu>
  );
}

function ViewAllLink({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate({ to })}
      className="text-xs text-muted-foreground hover:text-foreground transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {label}
    </button>
  );
}

function TopConsumerLag() {
  const navigate = useNavigate();
  const isReadOnly = useReadOnly();
  const [clearTarget, setClearTarget] = useState<ClearLagTarget | null>(null);
  const { data: groups = [] } = useConsumerGroups();

  // Empty/Dead groups keep retained offset backlog that never decreases, so ranking them
  // would bury live lag; they get their own quiet list below.
  const activeLagGroups = useMemo(
    () =>
      groups
        .filter((g) => !isStale(g))
        .sort((a, b) => b.totalLag - a.totalLag)
        .slice(0, 5),
    [groups],
  );
  const staleGroups = useMemo(
    () => groups.filter(isStale).sort((a, b) => b.totalLag - a.totalLag),
    [groups],
  );
  const topStaleGroups = staleGroups.slice(0, 3);

  const goToGroup = (groupId: string) =>
    navigate({ to: "/consumers/$groupId", params: { groupId } });

  return (
    <div className="glass-panel p-6 flex flex-col gap-3 min-w-0">
      <div className="flex items-center justify-between">
        <SectionTitle>Top consumer lag</SectionTitle>
        <div className="flex items-center gap-2">
          <WidgetRefreshButton queryKey={["consumer-groups"]} label="Refresh consumer groups" />
          <ViewAllLink to="/consumers" label="View all" />
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          compact
          icon="users"
          title="No consumer groups"
          description="No consumer groups exist on this cluster yet."
        />
      ) : (
        <>
          {activeLagGroups.length === 0 ? (
            <p className="py-2 text-xs text-muted-foreground">
              No active consumer groups right now. Every group is empty or dead.
            </p>
          ) : (
            <div className="flex flex-col">
              {activeLagGroups.map((g) => (
                <LagGroupRow
                  key={g.groupId}
                  g={g}
                  isReadOnly={isReadOnly}
                  onClear={setClearTarget}
                  onNavigate={goToGroup}
                />
              ))}
            </div>
          )}

          {topStaleGroups.length > 0 && (
            <div className="border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">
                Stale backlog, {staleGroups.length} inactive group{staleGroups.length === 1 ? "" : "s"}
              </p>
              <p className="text-xs text-muted-foreground/80 mb-1">
                Retained from empty or dead groups. It will not decrease until consumers rejoin.
              </p>
              <div className="flex flex-col opacity-80">
                {topStaleGroups.map((g) => (
                  <LagGroupRow
                    key={g.groupId}
                    g={g}
                    isReadOnly={isReadOnly}
                    onClear={setClearTarget}
                    onNavigate={goToGroup}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
      <ClearLagDialog target={clearTarget} onClose={() => setClearTarget(null)} />
    </div>
  );
}

export function DashboardLagSection() {
  const { data: groups = [] } = useConsumerGroups();
  const groupIds = useMemo(() => groups.map((g) => g.groupId), [groups]);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 items-start">
      <LagOverviewChart clusterGroupIds={groupIds} />
      <TopConsumerLag />
    </div>
  );
}

export function LargestTopics({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { data: topics = [] } = useKafkaQuery(["topics"], GetTopics, { staleTime: 30_000 });
  const topTopics = useMemo(
    () =>
      topics
        .filter((t) => !t.isInternal)
        .sort((a, b) => b.size - a.size)
        .slice(0, 5),
    [topics],
  );

  return (
    <div className={cn("glass-panel p-6 flex flex-col gap-3 min-w-0", className)}>
      <div className="flex items-center justify-between">
        <SectionTitle>Largest topics</SectionTitle>
        <div className="flex items-center gap-2">
          <WidgetRefreshButton queryKey={["topics"]} label="Refresh topics" />
          <ViewAllLink to="/topics" label="View all" />
        </div>
      </div>

      {topTopics.length === 0 ? (
        <EmptyState
          compact
          icon="layers"
          title="No user topics found"
          description="This cluster has no non-internal topics yet."
        />
      ) : (
        <div className="flex flex-col">
          {topTopics.map((t) => (
            <div
              key={t.name}
              onClick={() => navigate({ to: "/topics/$topicId", params: { topicId: t.name } })}
              className="flex items-center justify-between gap-3 h-9 px-2 -mx-2 rounded-md cursor-pointer hover:bg-secondary transition-colors"
            >
              <CopyableText value={t.name} textClassName="text-foreground text-xs" copyLabel="Copy topic name" />
              <div className="flex items-center gap-3 shrink-0 text-xs font-mono text-muted-foreground tabular-nums">
                <span>{t.partitions}p</span>
                <span className="text-foreground w-20 text-right">{formatBytes(t.size)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
