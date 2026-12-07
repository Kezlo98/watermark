import { useMemo } from "react";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { useSettingsStore } from "@/store/settings";
import { GetAlertConfig, GetConsumerGroups, GetDashboardData, GetTopics } from "@/lib/wails-client";
import { GetActiveTotalSeries } from "../../../bindings/watermark-01/internal/lagalert/lagalertservice";
import { LAG_WARN_THRESHOLD, splitActiveStale } from "@/lib/lag";
import type { ConsumerGroup } from "@/types/kafka";

// Same keys as the pages share; the header's global refresh drives updates, so no interval here.
const SHARED = { refetchInterval: false, staleTime: 30_000 } as const;

export const ANONYMOUS_PREFIX = "anonymous.";

/** Overview window id (recorder id) with its display label. */
export const OVERVIEW_WINDOWS = [
  { id: "1h", label: "1h" },
  { id: "12h", label: "12h" },
  { id: "1d", label: "24h" },
  { id: "7d", label: "7d" },
] as const;
export type OverviewWindow = (typeof OVERVIEW_WINDOWS)[number]["id"];

/** Topic most shared by the given groups (ties resolve alphabetically); undefined when none have topics. */
function topTopic(groups: readonly ConsumerGroup[]): string | undefined {
  const counts = new Map<string, number>();
  for (const g of groups) for (const t of g.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}

export function useActiveTotalSeries(window: OverviewWindow) {
  return useKafkaQuery(
    ["active-total-series", window],
    async () => (await GetActiveTotalSeries(window)) ?? [],
    SHARED,
  );
}

export function useOverviewData() {
  const clusterId = useSettingsStore((s) => s.activeClusterId);
  const groupsQ = useKafkaQuery(["consumer-groups"], GetConsumerGroups, SHARED);
  const topicsQ = useKafkaQuery(["topics"], GetTopics, SHARED);
  const dashQ = useKafkaQuery(["dashboard"], GetDashboardData, SHARED);
  const configQ = useKafkaQuery(["alert-config"], () => GetAlertConfig(clusterId as string), {
    ...SHARED,
    enabled: !!clusterId,
  });

  const groups = groupsQ.data;
  const topics = topicsQ.data;
  const rules = configQ.data?.rules;

  // Lowest enabled rule threshold; the elevated level when no rule is enabled.
  const threshold = useMemo(() => {
    const limits = (rules ?? []).filter((r) => r.enabled && r.warningLag > 0).map((r) => r.warningLag);
    return limits.length ? Math.min(...limits) : LAG_WARN_THRESHOLD;
  }, [rules]);

  const derived = useMemo(() => {
    if (!groups) return undefined;
    const { active, stale } = splitActiveStale(groups);
    const byLag = (a: ConsumerGroup, b: ConsumerGroup) => b.totalLag - a.totalLag;
    const activeByLag = [...active].sort(byLag);
    const staleByLag = [...stale].sort(byLag);
    const falling = activeByLag.filter((g) => g.totalLag >= threshold);
    const fallingTopics = new Set(falling.flatMap((g) => g.topics));
    const anonymousStale = stale.filter((g) => g.groupId.startsWith(ANONYMOUS_PREFIX));
    return {
      active: activeByLag,
      stale: staleByLag,
      falling,
      fallingTopic: topTopic(falling),
      fallingTopicCount: fallingTopics.size,
      staleLagSum: stale.reduce((sum, g) => sum + g.totalLag, 0),
      anonymousStaleCount: anonymousStale.length,
      staleTopic: topTopic(anonymousStale.length ? anonymousStale : stale),
    };
  }, [groups, threshold]);

  const userTopics = useMemo(() => topics?.filter((t) => !t.isInternal), [topics]);
  const topicStats = useMemo(() => {
    if (!userTopics) return undefined;
    const largest = userTopics.reduce<(typeof userTopics)[number] | undefined>(
      (best, t) => (!best || t.size > best.size ? t : best),
      undefined,
    );
    return { count: userTopics.length, size: userTopics.reduce((s, t) => s + t.size, 0), largest };
  }, [userTopics]);

  const refetch = () => {
    void groupsQ.refetch();
    void topicsQ.refetch();
    void dashQ.refetch();
  };

  return {
    isLoading: groupsQ.isLoading || topicsQ.isLoading,
    isError: groupsQ.isError || topicsQ.isError,
    refetch,
    groups,
    derived,
    threshold,
    topicStats,
    health: dashQ.data?.health ?? undefined,
    pollIntervalSec: configQ.data?.pollIntervalSec,
  };
}
