import { useMemo, useState } from "react";
import { Link, useParams, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ActiveMembersTable } from "@/components/consumers/active-members-table";
import { ConsumerActionDropdown } from "@/components/consumers/consumer-action-dropdown";
import { GroupStoryCard, GroupStoryCardSkeleton } from "@/components/consumers/group-story-card";
import { summarizeOffsets } from "@/components/consumers/group-offsets";
import { STATE_VARIANT } from "@/components/consumers/state-variant";
import { TopicPartitionsSection } from "@/components/consumers/topic-partitions-section";
import { DropGroupDialog } from "@/components/consumers/drop-group-dialog";
import { ClearLagDialog, type ClearLagTarget } from "@/components/consumers/clear-lag-dialog";
import { CopyableText } from "@/components/shared/copyable-text";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { useKafkaQuery, clusterQueryKey } from "@/hooks/use-kafka-query";
import { GetConsumerGroupDetail, DeleteRule, RestartMonitoring } from "@/lib/wails-client";
import { cn } from "@/lib/utils";
import { useReadOnly } from "@/hooks/use-read-only";
import { useSettingsStore } from "@/store/settings";
import { useLagAlertsStore } from "@/store/lag-alerts";
import type { ConsumerGroupState } from "@/types/kafka";

export function ConsumerDetailPage() {
  const { groupId } = useParams({ from: "/consumers/$groupId" });
  const router = useRouter();
  const queryClient = useQueryClient();
  const isReadOnly = useReadOnly();
  const { activeClusterId } = useSettingsStore();
  const { loadConfig } = useLagAlertsStore();

  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [clearTarget, setClearTarget] = useState<ClearLagTarget | null>(null);

  const display = useGroupDisplayName();

  const { data: detail, isError, error, refetch, isFetching } = useKafkaQuery(
    ["consumer-group-detail", groupId],
    () => GetConsumerGroupDetail(groupId),
  );

  const groupState = (detail?.state ?? "Unknown") as ConsumerGroupState;
  const canDrop = groupState === "Empty" || groupState === "Dead";
  const summary = useMemo(() => summarizeOffsets(detail?.offsets ?? []), [detail]);
  const totalLag = summary.totalLag;
  const noMembers = (detail?.members.length ?? 0) === 0;

  const topics = useMemo(() => {
    const map = new Map<string, NonNullable<typeof detail>["offsets"]>();
    for (const o of detail?.offsets ?? []) map.set(o.topic, [...(map.get(o.topic) ?? []), o]);
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([topic, parts]) => ({ topic, parts: parts.sort((a, b) => a.partition - b.partition) }));
  }, [detail]);

  const { title } = display({ groupId, topics: topics.map((t) => t.topic) });

  const handleDropSuccess = async (droppedId: string) => {
    let cascadeWarning: string | null = null;
    if (activeClusterId) {
      try {
        await loadConfig(activeClusterId);
        const freshConfig = useLagAlertsStore.getState().alertConfig;
        if (freshConfig) {
          const exact = freshConfig.rules.filter((r) => r.groupPattern === droppedId);
          for (const r of exact) {
            await DeleteRule(activeClusterId, r.id);
          }
          if (exact.length > 0) {
            await loadConfig(activeClusterId);
            await RestartMonitoring(activeClusterId);
          }
        }
      } catch (err) {
        cascadeWarning = err instanceof Error ? err.message : String(err);
      }
    }
    setDropTarget(null);
    toast.success(`Consumer group "${droppedId}" dropped`);
    if (cascadeWarning) {
      toast.warning(`Group dropped, but lag-alert cleanup failed: ${cascadeWarning}`);
    }
    queryClient.invalidateQueries({ queryKey: clusterQueryKey(activeClusterId, ["consumer-groups"]) });
    router.navigate({ to: "/consumers" });
  };

  const openClear = () =>
    setClearTarget({ type: "group", groupId, groupState, totalLag });

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-foreground-secondary">
        <Link to="/consumers" className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          Consumer groups
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="truncate text-muted-foreground">{title}</span>
      </nav>

      {isError ? (
        <EmptyState
          icon="alert-circle"
          title="Could not load this consumer group"
          description={error instanceof Error ? error.message : String(error)}
          action={
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => router.history.back()}>Back</Button>
              <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>Retry</Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <h1 className="page-title truncate text-2xl font-semibold text-foreground">{title}</h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {!detail ? (
                  <Skeleton className="h-4 w-72" />
                ) : (
                  <>
                    {canDrop && noMembers ? (
                      <span className={cn("font-medium", totalLag > 0 ? "text-lag" : "text-muted-foreground")}>
                        {`${groupState}, no members`}
                      </span>
                    ) : (
                      <StatusBadge status={STATE_VARIANT[groupState] ?? "empty"} label={groupState} className="font-medium" />
                    )}
                    <CopyableText
                      value={groupId}
                      alwaysShowCopy
                      copyLabel="Copy group ID"
                      className="max-w-[28rem]"
                      textClassName="text-foreground-secondary"
                    />
                    {detail.coordinator >= 0 && (
                      <span className="text-foreground-secondary">{`Coordinator: broker ${detail.coordinator}`}</span>
                    )}
                  </>
                )}
              </div>
            </div>
            {!isReadOnly && (
              <div className="flex shrink-0 items-center gap-2">
                <Button variant="outline" disabled={!detail || totalLag <= 0} onClick={openClear}>
                  Reset offsets
                </Button>
                <Button
                  variant="outline"
                  disabled={!canDrop}
                  title={canDrop ? undefined : "Group must be Empty or Dead to delete"}
                  onClick={() => setDropTarget(groupId)}
                  className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  Delete group
                </Button>
                <ConsumerActionDropdown compact groupId={groupId} />
              </div>
            )}
          </div>

          {!detail ? (
            <>
              <GroupStoryCardSkeleton />
              <Skeleton className="h-64 w-full rounded-xl" />
            </>
          ) : (
            <>
              <GroupStoryCard state={groupState} members={detail.members.length} summary={summary} />

              {topics.length === 0 ? (
                <EmptyState
                  icon="check-circle"
                  title="No offset or lag data"
                  description="This consumer group has no active topic subscriptions or committed offsets."
                />
              ) : (
                <div className="space-y-8">
                  {topics.map((t) => (
                    <TopicPartitionsSection
                      key={t.topic}
                      groupId={groupId}
                      groupState={groupState}
                      topic={t.topic}
                      partitions={t.parts}
                      onClear={isReadOnly ? undefined : setClearTarget}
                    />
                  ))}
                  <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-foreground-secondary">
                    <li className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-[2px] bg-data" />Consumed, up to the committed offset</li>
                    <li className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-[2px] bg-lag" />Unread, up to the high watermark</li>
                  </ul>
                </div>
              )}

              {!noMembers && <ActiveMembersTable members={detail.members} />}
            </>
          )}
        </>
      )}

      <DropGroupDialog
        groupId={dropTarget}
        onClose={() => setDropTarget(null)}
        onSuccess={handleDropSuccess}
      />
      <ClearLagDialog
        target={clearTarget}
        onClose={() => setClearTarget(null)}
      />
    </div>
  );
}
