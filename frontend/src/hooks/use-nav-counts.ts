import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { useActiveCluster } from "@/hooks/use-active-cluster";
import { GetTopics, GetConsumerGroups } from "@/lib/wails-client";
import { splitActiveStale } from "@/lib/lag";
import { useLagAlertsStore } from "@/store/lag-alerts";

// Same keys as the pages so data is shared; no interval of our own, pages and the global refresh drive updates.
const SHARED = { refetchInterval: false, staleTime: 30_000 } as const;

export interface NavCounts {
  topics?: number;
  activeGroups?: number;
  alerts: number;
  /** undefined when no cluster is active. */
  schemasConfigured?: boolean;
}

export function useNavCounts(): NavCounts {
  const cluster = useActiveCluster();
  const { data: topics } = useKafkaQuery(["topics"], GetTopics, SHARED);
  const { data: groups } = useKafkaQuery(["consumer-groups"], GetConsumerGroups, SHARED);
  const alerts = useLagAlertsStore((s) => s.unreadCount);

  return {
    topics: topics?.filter((t) => !t.isInternal).length,
    activeGroups: groups ? splitActiveStale(groups).active.length : undefined,
    alerts,
    schemasConfigured: cluster ? !!cluster.schemaRegistryUrl : undefined,
  };
}
