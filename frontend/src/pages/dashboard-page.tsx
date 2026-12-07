import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { LagTrendCard } from "@/components/dashboard/lag-overview-chart";
import {
  FallingBehindCard,
  OverviewHeading,
  StaleBacklogCard,
  StatsStrip,
} from "@/components/dashboard/dashboard-widgets";
import { useOverviewData } from "@/components/dashboard/overview-data";
import { useActiveCluster } from "@/hooks/use-active-cluster";
import { activeTotalLag } from "@/lib/lag";

export function DashboardPage() {
  const cluster = useActiveCluster();
  const data = useOverviewData();
  const { derived, groups, topicStats } = data;

  if (data.isError && !derived) {
    return (
      <EmptyState
        icon="alert-circle"
        title="Could not load the cluster overview"
        description="Consumer groups or topics failed to load. Check the connection and try again."
        action={<Button variant="outline" onClick={data.refetch}>Retry</Button>}
      />
    );
  }

  if (!data.isLoading && groups?.length === 0 && topicStats?.count === 0) {
    return (
      <div className="space-y-6">
        <OverviewHeading clusterName={cluster?.name} derived={derived} />
        <EmptyState icon="layers" title="This cluster is empty" description="No topics or consumer groups exist yet." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <OverviewHeading clusterName={cluster?.name} derived={derived} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 items-stretch">
        <LagTrendCard
          liveTotal={groups ? activeTotalLag(groups) : undefined}
          overThreshold={derived?.falling.length}
          activeCount={derived?.active.length}
          pollIntervalSec={data.pollIntervalSec}
        />
        <FallingBehindCard derived={derived} threshold={data.threshold} />
      </div>
      <StatsStrip data={data} schemasMissing={!!cluster && !cluster.schemaRegistryUrl} />
      {derived && derived.stale.length > 0 && <StaleBacklogCard derived={derived} />}
    </div>
  );
}
